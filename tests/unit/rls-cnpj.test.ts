import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import type { Business } from "@/lib/business";
import { cnpjCandidate, type CnpjRecord } from "@/lib/cnpj/candidate";
import { geocodeParams } from "@/lib/geocode";
import { planIngest } from "@/lib/ingest";
import { toCandidate } from "@/lib/osm-candidate";
import { createTestDb } from "../support/db";
import { NICHES, node } from "./factory";

const ANA = "00000000-0000-0000-0000-00000000000a";

describe("banco: fonte CNPJ", () => {
  let ctx: Awaited<ReturnType<typeof createTestDb>>;

  const call = async <T>(user: string, sql: string, params: unknown[] = []) =>
    (await ctx.as<{ r: T }>(user, `select ${sql} as r`, params))[0].r;
  const server = async <T>(sql: string, params: unknown[] = []) =>
    ctx.db.transaction(async (tx) => {
      await tx.exec("set local role service_role");
      return (await tx.query<{ r: T }>(`select ${sql} as r`, params)).rows[0].r;
    });

  const record = (i: number, changes: Partial<CnpjRecord> & { uf?: string; neighborhood_key?: string } = {}) => ({
    cnpj: String(i).padStart(14, "0"),
    root: String(i).padStart(8, "0"),
    name: `Empresa ${i}`,
    legal_name: null,
    niche_slugs: ["oficina-mecanica"],
    main_cnae: "4520001",
    uf: "RJ",
    ibge_code: 3304557,
    street: "Rua A",
    house_number: "1",
    complement: null,
    neighborhood: "Méier",
    neighborhood_key: "meier",
    postcode: null,
    phones: [`219876500${String(i).padStart(2, "0")}`],
    accountant_phones: [],
    email: null,
    accountant_email: false,
    opened_on: `2025-01-${String(i).padStart(2, "0")}`,
    root_branches: 1,
    name_companies: 1,
    reference: "2026-11",
    ...changes,
  });

  const items = ["osm", "cnpj"].map((source) => ({ niche_slug: "oficina-mecanica", source, cache_key: source }));
  const create = (ibge: number | null, region: object) =>
    call<string>(ANA, "create_search($1, $2::jsonb, $3::jsonb)", [ibge, JSON.stringify(region), JSON.stringify(items)]);
  const candidates = (search: string, neighborhoods: string[] | null = null) =>
    call<CnpjRecord[]>(ANA, "cnpj_candidates($1, $2, 0, 100)", [search, neighborhoods]);

  beforeAll(async () => {
    ctx = await createTestDb();
    await ctx.createUser(ANA);
    await ctx.db.query("insert into niches select * from jsonb_populate_recordset(null::niches, $1::jsonb)", [JSON.stringify(NICHES)]);
    await ctx.db.query(`insert into municipalities (ibge_code,name,search_name,uf,region) values
      (3304557,'Rio de Janeiro','rio','RJ','Sudeste'), (3303302,'Niterói','niteroi','RJ','Sudeste')`);
    const rows = [
      record(1),
      record(2, { neighborhood_key: "pilares" }),
      record(3, { ibge_code: 3303302 }),
      record(4, { niche_slugs: ["borracharia"] }),
      record(5, { uf: "SP", ibge_code: 3550308 }),
    ];
    await ctx.db.query("insert into cnpj_establishments select * from jsonb_populate_recordset(null::cnpj_establishments, $1::jsonb)", [JSON.stringify(rows)]);
  });

  it("filtra por cidade, bairro, estado e nicho", async () => {
    const city = await create(3304557, { type: "city" });
    expect((await candidates(city)).map((r) => r.name)).toEqual(["Empresa 2", "Empresa 1"]);
    expect((await candidates(city, ["meier"])).map((r) => r.name)).toEqual(["Empresa 1"]);
    const state = await create(null, { type: "state", uf: "RJ" });
    expect((await candidates(state)).map((r) => r.name)).toEqual(["Empresa 3", "Empresa 2", "Empresa 1"]);
    await expect(create(null, { type: "city" })).rejects.toThrow(/searches_place/);
  });

  it("liga cada empresa ao item da própria fonte e encerra uma fonte por vez", async () => {
    const search = await create(3304557, { type: "city" });
    const context = {
      ibgeCode: 3304557, wantedNiches: ["oficina-mecanica"], neighborhoods: [],
      chainReason: () => null, hash: (v: string) => v, newId: randomUUID,
    };
    const fromCnpj = planIngest((await candidates(search)).map(cnpjCandidate), [], context);
    await call(ANA, "save_businesses($1, $2::jsonb)", [search, JSON.stringify(fromCnpj)]);
    await call(ANA, "finish_search($1, null, 'cnpj')", [search]);

    // A mesma empresa chega depois pelo OpenStreetMap, com o mesmo telefone.
    const stored = await call<Business[]>(ANA, "city_businesses(array[3304557])");
    const element = node({ shop: "car_repair", name: "Outro nome", phone: "21 98765-0001" });
    const fromOsm = planIngest([toCandidate(element, NICHES)!], stored, context);
    await call(ANA, "save_businesses($1, $2::jsonb)", [search, JSON.stringify(fromOsm)]);

    const rows = await ctx.as<{ source: string; status: string; found: number }>(ANA, "select source, status, found from search_items where search_id = $1 order by source", [search]);
    expect(rows).toEqual([
      { source: "cnpj", status: "done", found: 2 },
      { source: "osm", status: "pending", found: 0 },
    ]);
    await call(ANA, "finish_search($1, null, 'osm')", [search]);
    const all = await call<Business[]>(ANA, "search_businesses($1)", [search]);
    expect(all).toHaveLength(2);
    expect(all.find((b) => b.sources.length === 2)).toMatchObject({
      sources: ["cnpj", "osm"],
      city_name: "Rio de Janeiro",
      uf: "RJ",
    });
  });

  it("a base pública é só de leitura", async () => {
    await expect(ctx.as(ANA, "delete from cnpj_establishments")).rejects.toThrow(/permission denied/);
    await expect(ctx.as(null, "select * from cnpj_establishments")).rejects.toThrow(/permission denied/);
  });

  it("a fila de geocodificação respeita o intervalo e o limite do dia", async () => {
    await expect(call(ANA, "take_geocode_slot(10)")).rejects.toThrow(/permission denied/);
    expect(await server("take_geocode_slot(2)")).toBe("ok");
    expect(await server("take_geocode_slot(2)")).toBe("wait");
    await ctx.db.query("update geocode_throttle set last_at = now() - interval '2 seconds'");
    expect(await server("take_geocode_slot(2)")).toBe("ok");
    await ctx.db.query("update geocode_throttle set last_at = now() - interval '2 seconds'");
    expect(await server("take_geocode_slot(2)")).toBe("daily");
  });

  it("monta o endereço da consulta", () => {
    const params = geocodeParams({ street: "Rua A", house_number: "10 B", postcode: null, city_name: "Rio de Janeiro", uf: "RJ" })!;
    expect(params.get("street")).toBe("10 Rua A");
    expect(params.get("countrycodes")).toBe("br");
    expect(geocodeParams({ street: null, house_number: null, postcode: null, city_name: "X", uf: "RJ" })).toBeNull();
  });
});
