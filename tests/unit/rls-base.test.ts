import { beforeAll, describe, expect, it } from "vitest";
import { CATEGORIES } from "@data/niches";
import { toNicheRows } from "@/lib/niche-rows";
import { DEFAULT_SETTINGS } from "@/lib/settings";
import { createTestDb } from "../support/db";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";

describe("banco: perfis, nichos e municípios", () => {
  let ctx: Awaited<ReturnType<typeof createTestDb>>;

  beforeAll(async () => {
    ctx = await createTestDb();
    await ctx.createUser(ANA);
    await ctx.createUser(BIA);
    await ctx.as(ANA, "insert into profiles (user_id, display_name) values ($1, 'Ana')", [ANA]);
  });

  it("cria o perfil com os padrões iguais aos do app", async () => {
    const [row] = await ctx.as<Record<string, unknown>>(ANA, "select * from profiles");
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      if (key !== "display_name") expect(row[key], key).toEqual(value);
    }
  });

  it("um usuário não vê nem altera o perfil de outro", async () => {
    expect(await ctx.as(BIA, "select * from profiles")).toHaveLength(0);
    await ctx.as(BIA, "update profiles set display_name = 'invasão'");
    const [row] = await ctx.as<{ display_name: string }>(ANA, "select display_name from profiles");
    expect(row.display_name).toBe("Ana");
    await expect(
      ctx.as(BIA, "insert into profiles (user_id) values ($1)", [ANA]),
    ).rejects.toThrow();
  });

  it("anônimo não acessa nenhuma tabela", async () => {
    for (const table of ["profiles", "municipalities", "niches", "niche_overrides"]) {
      await expect(ctx.as(null, `select * from ${table}`), table).rejects.toThrow(/permission denied/);
    }
  });

  it("aceita todo o catálogo de nichos", async () => {
    const rows = toNicheRows(CATEGORIES);
    await ctx.db.query(
      `insert into niches select * from jsonb_populate_recordset(null::niches, $1::jsonb)`,
      [JSON.stringify(rows)],
    );
    const result = await ctx.as<{ total: number }>(ANA, "select count(*)::int as total from niches");
    expect(result[0].total).toBe(59);
  });

  it("usuário logado não altera o catálogo nem os municípios", async () => {
    await expect(ctx.as(ANA, "delete from niches")).rejects.toThrow(/permission denied/);
    await expect(
      ctx.as(ANA, "insert into municipalities values (1,'x','x','RJ','SE')"),
    ).rejects.toThrow(/permission denied/);
  });

  it("os ajustes de nicho são separados por usuário", async () => {
    await ctx.as(ANA, "insert into niche_overrides (niche_slug, services) values ('pintor', '{Pintura}')");
    expect(await ctx.as(ANA, "select * from niche_overrides")).toHaveLength(1);
    expect(await ctx.as(BIA, "select * from niche_overrides")).toHaveLength(0);
  });
});
