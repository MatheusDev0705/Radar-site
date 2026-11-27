import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "../support/db";

/** Funções que só o servidor (chave secreta) pode chamar. */
const SERVER_ONLY = ["public_preview", "record_preview_event", "take_geocode_slot", "today_salt"];

describe("banco: permissões de todas as tabelas e funções", () => {
  let ctx: Awaited<ReturnType<typeof createTestDb>>;

  beforeAll(async () => {
    ctx = await createTestDb();
  });

  it("toda tabela tem RLS ligado", async () => {
    const { rows } = await ctx.db.query<{ relname: string }>(
      "select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity",
    );
    expect(rows).toEqual([]);
  });

  it("anônimo não acessa nenhuma tabela", async () => {
    const { rows } = await ctx.db.query<{ relname: string }>(
      `select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'
       and has_table_privilege('anon', oid, 'select, insert, update, delete')`,
    );
    expect(rows).toEqual([]);
  });

  it("anônimo não executa funções, e as do servidor são só dele", async () => {
    const { rows } = await ctx.db.query<{ name: string; anon: boolean; logged: boolean }>(
      `select proname as name,
              has_function_privilege('anon', oid, 'execute') as anon,
              has_function_privilege('authenticated', oid, 'execute') as logged
       from pg_proc
       where pronamespace = 'public'::regnamespace and prorettype <> 'trigger'::regtype`,
    );
    expect(rows.length).toBeGreaterThan(20);
    expect(rows.filter((r) => r.anon).map((r) => r.name)).toEqual([]);
    expect(rows.filter((r) => !r.logged).map((r) => r.name).sort()).toEqual(SERVER_ONLY);
  });

  it("funções com privilégio elevado são apenas as previstas", async () => {
    const { rows } = await ctx.db.query<{ name: string }>(
      "select proname as name from pg_proc where pronamespace = 'public'::regnamespace and prosecdef order by 1",
    );
    expect(rows.map((r) => r.name)).toEqual([...SERVER_ONLY, "take_google_quota"].sort());
  });
});
