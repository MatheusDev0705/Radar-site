import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import type { Business } from "@/lib/business";
import { planIngest } from "@/lib/ingest";
import { toCandidate } from "@/lib/osm-candidate";
import { createTestDb } from "../support/db";
import { NICHES, node } from "./factory";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";

describe("banco: busca, CRM e bloqueio", () => {
  let ctx: Awaited<ReturnType<typeof createTestDb>>;

  const call = async <T>(user: string, sql: string, params: unknown[] = []) =>
    (await ctx.as<{ r: T }>(user, `select ${sql} as r`, params))[0].r;

  const items = [{ niche_slug: "oficina-mecanica", cache_key: "chave" }];
  const search = (user: string, force = false) =>
    call<string>(user, "create_search(3304557, '{\"type\":\"city\"}', $1::jsonb, $2)", [JSON.stringify(items), force]);

  async function ingest(user: string, searchId: string) {
    const element = node({ shop: "car_repair", name: "Oficina Um", phone: "21 98765-4321" }, { id: 77 });
    const rows = planIngest([toCandidate(element, NICHES)!], [], {
      ibgeCode: 3304557,
      wantedNiches: ["oficina-mecanica"],
      neighborhoods: [],
      chainReason: () => null,
      hash: (v) => `h:${v}`,
      newId: randomUUID,
    });
    await call(user, "save_businesses($1, $2::jsonb)", [searchId, JSON.stringify(rows)]);
    await call(user, "finish_search($1)", [searchId]);
    return rows[0].id;
  }

  const results = (user: string, searchId: string) =>
    call<Business[]>(user, "search_businesses($1)", [searchId]);

  let first: string;
  let businessId: string;

  beforeAll(async () => {
    ctx = await createTestDb();
    await ctx.createUser(ANA);
    await ctx.createUser(BIA);
    await ctx.db.query("insert into niches select * from jsonb_populate_recordset(null::niches, $1::jsonb)", [JSON.stringify(NICHES)]);
    await ctx.db.query("insert into municipalities (ibge_code,name,search_name,uf,region) values (3304557,'Rio','rio','RJ','Sudeste')");
    await ctx.as(ANA, "insert into profiles (user_id, default_setup_price_cents) values ($1, 80000)", [ANA]);
    first = await search(ANA);
    businessId = await ingest(ANA, first);
  });

  it("grava a empresa com telefones e origem", async () => {
    const [found] = await results(ANA, first);
    expect(found).toMatchObject({
      id: businessId,
      name: "Oficina Um",
      external_ids: ["osm:node/77"],
      lead: null,
      blocked: false,
    });
    expect(found.phones).toEqual([{ national: "21987654321", is_mobile: true, inferred: false, accountant: false }]);
  });

  it("reaproveita o cache e permite forçar atualização", async () => {
    const cached = await search(ANA);
    const [item] = await ctx.as<{ status: string; from_cache: boolean; found: number }>(ANA, "select * from search_items where search_id = $1", [cached]);
    expect(item).toMatchObject({ status: "done", from_cache: true, found: 1 });
    expect(await results(ANA, cached)).toHaveLength(1);
    const forced = await search(ANA, true);
    expect(await ctx.as(ANA, "select * from search_items where search_id = $1 and status = 'pending'", [forced])).toHaveLength(1);
  });

  it("outro usuário não vê nem usa nada", async () => {
    expect(await results(BIA, first)).toEqual([]);
    expect(await ctx.as(BIA, "select * from businesses")).toEqual([]);
    expect(await call(BIA, "get_business($1)", [businessId])).toBeNull();
    await expect(call(BIA, "save_businesses($1, '[]')", [first])).rejects.toThrow(/não encontrada/);
    expect(await call(BIA, "add_to_crm(array[$1]::uuid[])", [businessId])).toBe(0);
    await expect(
      ctx.as(BIA, "insert into leads (business_id) values ($1)", [businessId]),
    ).rejects.toThrow(/foreign key/);
    const mine = await search(BIA);
    expect(await ctx.as(BIA, "select * from search_items where search_id = $1 and from_cache", [mine])).toEqual([]);
  });

  it("anônimo não executa funções", async () => {
    await expect(ctx.as(null, "select messages_sent_today()")).rejects.toThrow(/permission denied/);
    await expect(ctx.as(null, "select search_businesses($1)", [first])).rejects.toThrow(/permission denied/);
  });

  it("adiciona ao CRM uma vez, com os preços padrão", async () => {
    expect(await call(ANA, "add_to_crm(array[$1]::uuid[])", [businessId])).toBe(1);
    expect(await call(ANA, "add_to_crm(array[$1]::uuid[])", [businessId])).toBe(0);
    const [lead] = await ctx.as<{ setup_price_cents: number }>(ANA, "select * from leads");
    expect(lead.setup_price_cents).toBe(80000);
  });

  it("registra o envio e muda para Contatado", async () => {
    await call(ANA, "register_message($1, 'whatsapp_opened', '{}')", [businessId]);
    expect(await call(ANA, "messages_sent_today()")).toBe(0);
    await call(ANA, "register_message($1, 'message_sent', '{\"variant\":1}')", [businessId]);
    expect(await call(ANA, "messages_sent_today()")).toBe(1);
    expect((await results(ANA, first))[0].lead?.status).toBe("contatado");
    const events = await ctx.as<{ type: string }>(ANA, "select type from lead_events order by id");
    expect(events.map((e) => e.type)).toEqual(["added", "whatsapp_opened", "message_sent", "status_changed"]);
  });

  it("Não quer contato bloqueia para sempre, mesmo apagando a empresa", async () => {
    await call(ANA, "block_business($1)", [businessId]);
    expect(await results(ANA, first)).toEqual([]);
    await expect(call(ANA, "register_message($1, 'message_sent', '{}')", [businessId])).rejects.toThrow(/Não quer contato/);
    await expect(ctx.as(ANA, "delete from blocklist")).rejects.toThrow(/permission denied/);

    await ctx.as(ANA, "delete from businesses");
    expect(await ctx.as(ANA, "select * from leads")).toEqual([]);

    // A mesma empresa volta numa busca nova e continua escondida.
    const again = await search(ANA, true);
    const newId = await ingest(ANA, again);
    expect(await results(ANA, again)).toEqual([]);
    expect(await call(ANA, "add_to_crm(array[$1]::uuid[])", [newId])).toBe(0);
  });
});
