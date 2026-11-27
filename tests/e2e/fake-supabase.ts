/**
 * Simulador do Supabase só para testes de ponta a ponta, sem Docker e sem
 * conta na nuvem. Roda as migrações reais num Postgres em memória (PGlite),
 * com os mesmos papéis e regras de acesso (RLS).
 *
 * Cobre apenas o que o app usa: login por senha, leitura e escrita simples na
 * API REST e chamadas de função (RPC). Não substitui um teste no Supabase real.
 */
import { createHmac, randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { CATEGORIES } from "../../data/niches";
import { toNicheRows } from "../../src/lib/niche-rows";
import { createTestDb } from "../support/db";
import { E2E } from "./env";

const SECRET = "segredo-apenas-de-teste";

const b64 = (value: object | Buffer) =>
  (Buffer.isBuffer(value) ? value : Buffer.from(JSON.stringify(value))).toString("base64url");

function signToken(userId: string, email: string) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "HS256", typ: "JWT" });
  const body = b64({ sub: userId, email, role: "authenticated", iat: now, exp: now + 3600 });
  const signature = b64(createHmac("sha256", SECRET).update(`${head}.${body}`).digest());
  return `${head}.${body}.${signature}`;
}

function readToken(token: string): { sub: string; email: string } | null {
  const [head, body, signature] = token.split(".");
  if (!signature) return null;
  const expected = b64(createHmac("sha256", SECRET).update(`${head}.${body}`).digest());
  if (signature !== expected) return null;
  return JSON.parse(Buffer.from(body, "base64url").toString());
}

const ident = (name: string) => {
  if (!/^[a-z_][a-z0-9_]*$/i.test(name)) throw new Error(`nome inválido: ${name}`);
  return `"${name}"`;
};

const OPERATORS: Record<string, string> = {
  eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=", like: "like", ilike: "ilike",
};
const RESERVED = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);

function where(table: string, query: URLSearchParams, params: unknown[]) {
  const clauses: string[] = [];
  for (const [key, raw] of query) {
    if (RESERVED.has(key)) continue;
    const column = `${ident(table)}.${ident(key)}`;
    const negate = raw.startsWith("not.");
    const expression = negate ? raw.slice(4) : raw;
    const dot = expression.indexOf(".");
    const operator = expression.slice(0, dot);
    const value = expression.slice(dot + 1);
    let clause: string;
    if (operator === "is") {
      if (!["null", "true", "false"].includes(value)) throw new Error("filtro is inválido");
      clause = `${column} is ${value}`;
    } else if (operator === "in") {
      const items = value.slice(1, -1).split(",").map((v) => v.replace(/^"|"$/g, ""));
      const marks = items.map((item) => `$${params.push(item)}`);
      clause = items[0] === "" ? "false" : `${column} in (${marks.join(",")})`;
    } else if (OPERATORS[operator]) {
      const arg = operator.endsWith("like") ? value.replace(/\*/g, "%") : value;
      clause = `${column} ${OPERATORS[operator]} $${params.push(arg)}`;
    } else {
      throw new Error(`filtro não suportado: ${operator}`);
    }
    clauses.push(negate ? `not (${clause})` : clause);
  }
  return clauses.length ? `where ${clauses.join(" and ")}` : "";
}

function orderBy(query: URLSearchParams) {
  const order = query.get("order");
  if (!order) return "";
  const parts = order.split(",").map((part) => {
    const [column, ...flags] = part.split(".");
    const direction = flags.includes("desc") ? "desc" : "asc";
    const nulls = flags.includes("nullslast") ? " nulls last" : flags.includes("nullsfirst") ? " nulls first" : "";
    return `${ident(column)} ${direction}${nulls}`;
  });
  return `order by ${parts.join(", ")}`;
}

async function main() {
  const ctx = await createTestDb();
  const userId = await ctx.createUser("00000000-0000-0000-0000-0000000000e2");

  await ctx.db.query(
    "insert into niches select * from jsonb_populate_recordset(null::niches, $1::jsonb)",
    [JSON.stringify(toNicheRows(CATEGORIES))],
  );
  await ctx.db.query(
    `insert into municipalities (ibge_code, name, search_name, uf, region) values
     (3304557, 'Rio de Janeiro', 'rio de janeiro', 'RJ', 'Sudeste'),
     (3303302, 'Niterói', 'niteroi', 'RJ', 'Sudeste'),
     (3550308, 'São Paulo', 'sao paulo', 'SP', 'Sudeste')`,
  );

  const pet = (cnpj: number, name: string, extra: object) => ({
    cnpj: String(cnpj).padStart(14, "0"), root: String(cnpj).padStart(8, "0"), name, legal_name: null,
    niche_slugs: ["pet-shop"], main_cnae: "4789004", uf: "RJ", ibge_code: 3303302,
    street: "Rua da Receita", house_number: "5", complement: null, neighborhood: "Centro",
    neighborhood_key: "centro", postcode: null, phones: [], accountant_phones: [], email: null,
    accountant_email: false, opened_on: "2025-05-10", root_branches: 1, name_companies: 1,
    reference: "2026-11", ...extra,
  });
  await ctx.db.query(
    "insert into cnpj_establishments select * from jsonb_populate_recordset(null::cnpj_establishments, $1::jsonb)",
    [JSON.stringify([
      pet(1, "Pet Feliz", { phones: ["21955550001"] }),
      pet(2, "Bicho Bom", {
        ibge_code: 3304557, street: "Avenida Contábil Longa", phones: ["21955550002"],
        accountant_phones: ["21955550002"], opened_on: "2024-02-01",
      }),
    ])],
  );

  type Role = { role: "anon" | "authenticated" | "service_role"; userId: string };

  function roleOf(request: IncomingMessage): Role {
    const bearer = request.headers.authorization?.replace(/^Bearer /i, "") ?? "";
    if (bearer === E2E.secretKey || request.headers.apikey === E2E.secretKey) {
      return { role: "service_role", userId: "" };
    }
    const claims = readToken(bearer);
    return claims ? { role: "authenticated", userId: claims.sub } : { role: "anon", userId: "" };
  }

  async function query<T>(who: Role, sql: string, params: unknown[]) {
    return ctx.db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [who.userId]);
      await tx.exec(`set local role ${who.role}`);
      return (await tx.query<T>(sql, params)).rows;
    });
  }

  const jsonAgg = (inner: string) => `with r as (${inner}) select coalesce(json_agg(r), '[]') as data from r`;

  async function primaryKey(table: string) {
    const { rows } = await ctx.db.query<{ attname: string }>(
      `select a.attname from pg_index i
       join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey)
       where i.indrelid = $1::regclass and i.indisprimary`,
      [`public.${table}`],
    );
    return rows.map((r) => r.attname);
  }

  async function rpc(who: Role, name: string, args: Record<string, unknown>) {
    const { rows } = await ctx.db.query<{ names: string[] | null; types: string[]; many: boolean }>(
      `select p.proargnames as names, p.proretset as many,
              array(select format_type(t, null) from unnest(p.proargtypes) t) as types
       from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = $1`,
      [name],
    );
    const fn = rows[0];
    if (!fn) throw new Error(`função ${name} não existe`);
    const params: unknown[] = [];
    const list = Object.entries(args).map(([key, value]) => {
      const type = fn.types[fn.names?.indexOf(key) ?? -1];
      if (!type) throw new Error(`argumento ${key} não existe em ${name}`);
      if (value === null) return `${ident(key)} => null::${type}`;
      if (type === "json" || type === "jsonb") {
        return `${ident(key)} => $${params.push(JSON.stringify(value))}::${type}`;
      }
      if (type.endsWith("[]")) {
        const mark = `$${params.push(JSON.stringify(value))}`;
        return `${ident(key)} => array(select json_array_elements_text(${mark}::json))::${type}`;
      }
      return `${ident(key)} => $${params.push(String(value))}::${type}`;
    });
    const call = `public.${ident(name)}(${list.join(", ")})`;
    const sql = fn.many ? jsonAgg(`select * from ${call}`) : `select to_json(${call}) as data`;
    const result = await query<{ data: unknown }>(who, sql, params);
    return result[0]?.data ?? null;
  }

  async function rest(request: IncomingMessage, url: URL, body: unknown) {
    const who = roleOf(request);
    const path = url.pathname.replace("/rest/v1/", "");
    if (path.startsWith("rpc/")) {
      return { status: 200, data: await rpc(who, path.slice(4), (body ?? {}) as Record<string, unknown>) };
    }

    const table = path;
    const target = `public.${ident(table)}`;
    const prefer = String(request.headers.prefer ?? "");
    const select = url.searchParams.get("select") ?? "*";
    const columns = select === "*" ? "*" : select.split(",").map((c) => ident(c.trim())).join(",");
    const params: unknown[] = [];
    const method = request.method ?? "GET";

    if (method === "GET" || method === "HEAD") {
      const filter = where(table, url.searchParams, params);
      const limit = url.searchParams.get("limit");
      const offset = Number(url.searchParams.get("offset") ?? 0);
      const page = `${limit ? `limit ${Number(limit)}` : "limit 1000"} offset ${offset}`;
      const inner = `select ${columns} from ${target} ${filter} ${orderBy(url.searchParams)} ${page}`;
      const [{ data }] = await query<{ data: unknown[] }>(who, jsonAgg(inner), params);
      const headers: Record<string, string> = {};
      if (prefer.includes("count=exact")) {
        const countParams: unknown[] = [];
        const countSql = `select count(*)::int as total from ${target} ${where(table, url.searchParams, countParams)}`;
        const [{ total }] = await query<{ total: number }>(who, countSql, countParams);
        const range = data.length ? `${offset}-${offset + data.length - 1}` : "*";
        headers["content-range"] = `${range}/${total}`;
      }
      return { status: 200, data, headers };
    }

    const returning = prefer.includes("return=representation");
    const finish = async (statement: string, status: number) => {
      if (!returning) {
        await query(who, statement, params);
        return { status: status === 201 ? 201 : 204, data: null };
      }
      const sql = jsonAgg(`${statement} returning ${columns}`);
      const [{ data }] = await query<{ data: unknown[] }>(who, sql, params);
      return { status, data };
    };

    if (method === "POST") {
      const rows = (Array.isArray(body) ? body : [body]) as Record<string, unknown>[];
      const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))];
      const list = keys.map(ident).join(",");
      params.push(JSON.stringify(rows));
      let sql = `insert into ${target} (${list}) select ${list} from json_populate_recordset(null::${target}, $1::json)`;
      const conflict = url.searchParams.get("on_conflict")?.split(",") ?? (await primaryKey(table));
      if (prefer.includes("resolution=merge-duplicates")) {
        const updates = keys.filter((k) => !conflict.includes(k)).map((k) => `${ident(k)} = excluded.${ident(k)}`);
        sql += ` on conflict (${conflict.map(ident).join(",")}) ${updates.length ? `do update set ${updates.join(",")}` : "do nothing"}`;
      } else if (prefer.includes("resolution=ignore-duplicates")) {
        sql += ` on conflict (${conflict.map(ident).join(",")}) do nothing`;
      }
      return finish(sql, 201);
    }

    if (method === "PATCH") {
      const keys = Object.keys(body as object);
      params.push(JSON.stringify(body));
      const sets = keys.map(
        (k) => `${ident(k)} = (select ${ident(k)} from json_populate_record(null::${target}, $1::json))`,
      );
      return finish(`update ${target} set ${sets.join(",")} ${where(table, url.searchParams, params)}`, 200);
    }

    if (method === "DELETE") {
      return finish(`delete from ${target} ${where(table, url.searchParams, params)}`, 200);
    }
    return { status: 405, data: { message: "método não suportado" } };
  }

  const files = new Map<string, { bytes: Buffer; type: string }>();

  /** Envio, leitura pública e exclusão de arquivos. */
  async function storage(request: IncomingMessage, url: URL, raw: Buffer, response: ServerResponse) {
    const path = decodeURIComponent(url.pathname.replace("/storage/v1/object/", ""));
    if (request.method === "GET" && path.startsWith("public/")) {
      const file = files.get(path.slice("public/".length));
      if (!file) return response.writeHead(404).end();
      return response.writeHead(200, { "content-type": file.type }).end(file.bytes);
    }
    const who = roleOf(request);
    const [bucket, ...rest] = path.split("/");
    if (request.method === "POST" && bucket === "list") {
      const { prefix } = JSON.parse(raw.toString()) as { prefix: string };
      const rows = await query<{ name: string }>(
        who, "select name from storage.objects where bucket_id = $1 and name like $2",
        [rest[0], `${prefix}/%`],
      );
      const items = rows.map((r) => ({ name: r.name.slice(prefix.length + 1) }));
      return response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(items));
    }
    if (request.method === "POST") {
      const type = String(request.headers["content-type"]);
      const { rows } = await ctx.db.query<{ file_size_limit: number; allowed_mime_types: string[] }>(
        "select * from storage.buckets where id = $1", [bucket],
      );
      if (!rows[0] || raw.length > Number(rows[0].file_size_limit) || !rows[0].allowed_mime_types.includes(type)) {
        throw new Error("arquivo recusado pelo bucket");
      }
      await query(who, "insert into storage.objects (bucket_id, name) values ($1, $2)", [bucket, rest.join("/")]);
      files.set(path, { bytes: raw, type });
      return response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ Key: path }));
    }
    if (request.method === "DELETE") {
      const { prefixes } = JSON.parse(raw.toString()) as { prefixes: string[] };
      for (const name of prefixes) {
        const removed = await query(who, "delete from storage.objects where bucket_id = $1 and name = $2 returning id", [bucket, name]);
        if (removed.length) files.delete(`${bucket}/${name}`);
      }
      return response.writeHead(200, { "content-type": "application/json" }).end("[]");
    }
    return response.writeHead(404).end();
  }

  const user = { id: userId, aud: "authenticated", role: "authenticated", email: E2E.email, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };

  function auth(request: IncomingMessage, url: URL, body: Record<string, string> | null) {
    if (url.pathname === "/auth/v1/token") {
      const refreshing = url.searchParams.get("grant_type") === "refresh_token";
      if (!refreshing && (body?.email !== E2E.email || body?.password !== E2E.password)) {
        return { status: 400, data: { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" } };
      }
      return {
        status: 200,
        data: {
          access_token: signToken(userId, E2E.email),
          refresh_token: randomUUID(),
          token_type: "bearer",
          expires_in: 3600,
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          user,
        },
      };
    }
    if (url.pathname === "/auth/v1/user") {
      return roleOf(request).role === "authenticated"
        ? { status: 200, data: user }
        : { status: 401, data: { code: 401, msg: "invalid token" } };
    }
    if (url.pathname === "/auth/v1/logout") return { status: 204, data: null };
    return { status: 404, data: { msg: "não simulado" } };
  }

  async function handle(request: IncomingMessage, response: ServerResponse) {
    response.setHeader("access-control-allow-origin", "*");
    response.setHeader("access-control-allow-headers", "*");
    response.setHeader("access-control-allow-methods", "*");
    if (request.method === "OPTIONS") return response.writeHead(204).end();

    const url = new URL(request.url ?? "/", "http://localhost");
    if (url.pathname === "/saude") return response.writeHead(200).end("ok");
    if (url.pathname === "/places") {
      return response.writeHead(200, { "content-type": "application/json" }).end(
        JSON.stringify({
          places: [{ id: "ChIJsimulado123", displayName: { text: "Resultado Simulado" }, formattedAddress: "Rua Simulada, 1" }],
        }),
      );
    }
    if (url.pathname === "/nominatim") {
      // Um ponto diferente para cada endereço.
      const shift = (url.searchParams.get("street")?.length ?? 0) / 1000;
      return response
        .writeHead(200, { "content-type": "application/json" })
        .end(JSON.stringify([{ lat: String(-22.88 - shift), lon: "-43.1" }]));
    }

    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk as Buffer);
    const raw = Buffer.concat(chunks);
    const text = raw.toString("utf8");

    let result: { status: number; data: unknown; headers?: Record<string, string> };
    try {
      if (url.pathname.startsWith("/storage/")) return await storage(request, url, raw, response);
      const body = text ? JSON.parse(text) : null;
      result = url.pathname.startsWith("/auth/")
        ? auth(request, url, body)
        : await rest(request, url, body);
    } catch (error) {
      const e = error as { message: string; code?: string };
      console.error(`[simulador] ${request.method} ${url.pathname}: ${e.message}`);
      const status = e.code === "42501" ? 403 : e.code === "23505" ? 409 : 400;
      result = { status, data: { message: e.message, code: e.code ?? "PGRST000" } };
    }

    // .single() pede um objeto só.
    if (String(request.headers.accept).includes("vnd.pgrst.object") && Array.isArray(result.data)) {
      result =
        result.data.length === 1
          ? { ...result, data: result.data[0] }
          : { status: 406, data: { code: "PGRST116", message: "esperava uma linha" } };
    }
    response.writeHead(result.status, { "content-type": "application/json", ...result.headers });
    response.end(result.status === 204 || request.method === "HEAD" ? undefined : JSON.stringify(result.data));
  }

  createServer((request, response) => void handle(request, response)).listen(E2E.supabasePort, () =>
    console.log(`Simulador do Supabase em http://localhost:${E2E.supabasePort}`),
  );
}

void main();
