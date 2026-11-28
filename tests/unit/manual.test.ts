import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import type { Business } from "@/lib/business";
import { planIngest } from "@/lib/ingest";
import { manualCandidate, manualSchema } from "@/lib/manual";
import { createTestDb } from "../support/db";
import { NICHES } from "./factory";

const form = {
  name: "Oficina Anotada", niche: "oficina-mecanica", ibgeCode: "3304557", neighborhood: "Pilares",
  street: "", houseNumber: "", phone: "21 98888-1234", instagram: "@anotada", website: "", note: "",
};

describe("empresa adicionada à mão", () => {
  it("valida e converte o formulário", () => {
    const candidate = manualCandidate(manualSchema.parse(form), "id");
    expect(candidate).toMatchObject({
      source: "manual",
      phones: [{ national: "21988881234", isMobile: true }],
      links: ["https://www.instagram.com/anotada"],
      website: null,
    });
  });

  it("exige um jeito de falar com a empresa", () => {
    expect(manualSchema.safeParse({ ...form, phone: "", instagram: "" }).success).toBe(false);
    expect(manualSchema.safeParse({ ...form, phone: "123" }).success).toBe(false);
    expect(manualSchema.safeParse({ ...form, ibgeCode: "" }).success).toBe(false);
  });

  describe("no banco", () => {
    const USER = "00000000-0000-0000-0000-00000000000a";
    let ctx: Awaited<ReturnType<typeof createTestDb>>;
    const call = async <T>(sql: string, params: unknown[] = []) =>
      (await ctx.as<{ r: T }>(USER, `select ${sql} as r`, params))[0].r;
    const rows = () =>
      planIngest([manualCandidate(manualSchema.parse(form), randomUUID())], [], {
        ibgeCode: 3304557, wantedNiches: ["oficina-mecanica"], neighborhoods: [],
        chainReason: () => null, hash: (v) => v, newId: randomUUID,
      });

    beforeAll(async () => {
      ctx = await createTestDb();
      await ctx.createUser(USER);
      await ctx.db.query("insert into niches select * from jsonb_populate_recordset(null::niches, $1::jsonb)", [JSON.stringify(NICHES)]);
      await ctx.db.query("insert into municipalities (ibge_code,name,search_name,uf,region) values (3304557,'Rio','rio','RJ','Sudeste')");
    });

    it("grava fora de uma busca e respeita o bloqueio", async () => {
      const first = rows();
      await call("save_businesses(null, $1::jsonb)", [JSON.stringify(first)]);
      expect(await call<Business>("get_business($1)", [first[0].id])).toMatchObject({
        sources: ["manual"],
        site_class: "social",
      });
      await call("block_business($1)", [first[0].id]);
      const again = rows();
      await call("save_businesses(null, $1::jsonb)", [JSON.stringify(again)]);
      expect(await call("get_business($1)", [again[0].id])).toBeNull();
    });
  });
});
