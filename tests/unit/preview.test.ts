import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { planIngest } from "@/lib/ingest";
import { toCandidate } from "@/lib/osm-candidate";
import { deviceOf, isBot } from "@/lib/visitor";
import { createTestDb } from "../support/db";
import { NICHES, node } from "./factory";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const ANDROID =
  "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36";
const DESKTOP =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

describe("robôs", () => {
  it.each([
    "WhatsApp/2.23.20.0 A",
    "WhatsApp/2.2346.52 W",
    "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "TelegramBot (like TwitterBot)",
    "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)",
    "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    "Mozilla/5.0 AppleWebKit/537.36 HeadlessChrome/130.0.0.0 Safari/537.36",
    "curl/8.4.0 (x86_64-pc-linux-gnu) libcurl/8.4.0",
    "",
  ])("ignora %j", (agent) => expect(isBot(agent)).toBe(true));

  it.each([IPHONE, ANDROID, DESKTOP, `${IPHONE} Instagram 340.0`, `${ANDROID} [FB_IAB/FB4A;FBAV/480.0]`])(
    "aceita navegador de gente: %s",
    (agent) => expect(isBot(agent)).toBe(false),
  );

  it("reconhece o tipo de aparelho", () => {
    expect([IPHONE, ANDROID, DESKTOP, "Mozilla/5.0 (iPad; CPU OS 18_0)"].map(deviceOf)).toEqual([
      "celular", "celular", "computador", "tablet",
    ]);
  });
});

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";

describe("banco: prévia e contador", () => {
  let ctx: Awaited<ReturnType<typeof createTestDb>>;
  let business: string;
  let lead: string;
  let site: string;
  let code: string;

  const call = async <T>(user: string, sql: string, params: unknown[] = []) =>
    (await ctx.as<{ r: T }>(user, `select ${sql} as r`, params))[0].r;
  /** Como o servidor, com a chave secreta. */
  const server = async <T>(sql: string, params: unknown[] = []) =>
    ctx.db.transaction(async (tx) => {
      await tx.exec("set local role service_role");
      return (await tx.query<{ r: T }>(`select ${sql} as r`, params)).rows[0].r;
    });
  const record = (kind: string, visitor: string, target = code) =>
    server<boolean>("record_preview_event($1, $2, 'celular', $3)", [target, kind, visitor]);
  const stats = () => call<Record<string, unknown>>(ANA, "site_stats($1)", [site]);

  beforeAll(async () => {
    ctx = await createTestDb();
    await ctx.createUser(ANA);
    await ctx.createUser(BIA);
    await ctx.db.query("insert into niches select * from jsonb_populate_recordset(null::niches, $1::jsonb)", [JSON.stringify(NICHES)]);
    await ctx.db.query("insert into municipalities (ibge_code,name,search_name,uf,region) values (3304557,'Rio','rio','RJ','Sudeste')");
    await ctx.as(ANA, "insert into profiles (user_id, display_name, whatsapp) values ($1, 'Ana', '21911112222')", [ANA]);
    const search = await call<string>(ANA, "create_search(3304557, '{\"type\":\"city\"}', '[{\"niche_slug\":\"oficina-mecanica\",\"cache_key\":\"k\"}]')");
    const rows = planIngest([toCandidate(node({ shop: "car_repair", name: "Oficina P", phone: "21 98888-7777" }), NICHES)!], [], {
      ibgeCode: 3304557, wantedNiches: ["oficina-mecanica"], neighborhoods: [],
      chainReason: () => null, hash: (v) => v, newId: randomUUID,
    });
    await call(ANA, "save_businesses($1, $2::jsonb)", [search, JSON.stringify(rows)]);
    business = rows[0].id;
    await call(ANA, "add_to_crm(array[$1]::uuid[])", [business]);
    [{ id: lead }] = await ctx.as<{ id: string }>(ANA, "select id from leads");
    site = await call<string>(ANA, "create_site($1, 'oficina', '{}', '<html>')", [lead]);
  });

  it("não há página antes de publicar", async () => {
    expect(await call(ANA, "get_business($1)", [business])).toMatchObject({ preview_code: null });
    code = await call<string>(ANA, "publish_preview($1, 30)", [site]);
    expect(code).toMatch(/^[0-9a-f]{20}$/);
    expect(await call(ANA, "publish_preview($1, 10)", [site])).toBe(code);
    expect(await call(ANA, "get_business($1)", [business])).toMatchObject({ preview_code: code });
    expect(await server("public_preview($1)", [code])).toMatchObject({ owner_name: "Ana", owner_id: ANA });
  });

  it("visitante anônimo e outro usuário não chamam as funções do servidor", async () => {
    for (const user of [null, BIA, ANA]) {
      await expect(ctx.as(user, "select public_preview($1)", [code])).rejects.toThrow(/permission denied/);
      await expect(ctx.as(user, "select record_preview_event($1,'visit','celular','x')", [code])).rejects.toThrow(/permission denied/);
      await expect(ctx.as(user, "select today_salt()")).rejects.toThrow(/permission denied/);
    }
    await expect(ctx.as(ANA, "select * from daily_salts")).rejects.toThrow(/permission denied/);
    await expect(call(BIA, "publish_preview($1, 30)", [site])).rejects.toThrow(/não encontrado/);
  });

  it("conta visitas, visitantes e cliques", async () => {
    await record("visit", "v1");
    await record("visit", "v1");
    await record("visit", "v2");
    await record("cta", "v1");
    expect(await stats()).toMatchObject({ visits: 3, visitors: 2, clicks: 1 });
    const events = await ctx.as<{ type: string }>(ANA, "select type from lead_events where type like 'preview_opened' or type = 'cta_clicked' order by id");
    expect(events.map((e) => e.type)).toEqual(["preview_opened", "preview_opened", "cta_clicked"]);
    expect(await ctx.as(BIA, "select * from preview_events")).toEqual([]);
  });

  it("não guarda IP em nenhuma coluna", async () => {
    const columns = await ctx.db.query<{ column_name: string }>(
      "select column_name from information_schema.columns where table_name = 'preview_events'",
    );
    expect(columns.rows.map((c) => c.column_name).sort()).toEqual(
      ["created_at", "device", "id", "kind", "read_at", "site_id", "user_id", "visitor"],
    );
  });

  it("limita as requisições por visitante", async () => {
    let accepted = 0;
    for (let i = 0; i < 40; i++) if (await record("visit", "insistente")) accepted++;
    // Pode virar o minuto no meio do teste.
    expect(accepted).toBeGreaterThanOrEqual(20);
    expect(accepted).toBeLessThan(40);
  });

  it("troca o sal por dia e apaga o antigo", async () => {
    await ctx.db.query("insert into daily_salts values ('2020-01-01', 'velho')");
    const salt = await server<string>("today_salt()");
    expect(await server("today_salt()")).toBe(salt);
    const { rows } = await ctx.db.query("select * from daily_salts");
    expect(rows).toHaveLength(1);
  });

  it("o dono só marca o alerta como visto", async () => {
    await ctx.as(ANA, "update preview_events set read_at = now() where kind = 'cta'");
    await expect(ctx.as(ANA, "update preview_events set visitor = 'x'")).rejects.toThrow(/permission denied/);
    await expect(ctx.as(ANA, "delete from preview_events")).rejects.toThrow(/permission denied/);
  });

  it("envio da prévia a quem já foi contatado muda a etapa", async () => {
    const send = (text: string) =>
      call(ANA, "register_message($1, 'message_sent', $2::jsonb)", [business, JSON.stringify({ text })]);
    await send(`veja https://x.test/p/${code}`);
    const status = async () => (await ctx.as<{ status: string }>(ANA, "select status from leads"))[0].status;
    expect(await status()).toBe("contatado"); // primeiro contato
    await send(`veja https://x.test/p/${code}`);
    expect(await status()).toBe("previa_enviada");
  });

  it("link desligado ou vencido não abre nem conta", async () => {
    await ctx.as(ANA, "update sites set expires_at = now() - interval '1 day'");
    expect(await server("public_preview($1)", [code])).toBeNull();
    expect(await record("visit", "v3")).toBe(false);
    await ctx.as(ANA, "update sites set expires_at = now() + interval '1 day', active = false");
    expect(await server("public_preview($1)", [code])).toBeNull();
  });
});
