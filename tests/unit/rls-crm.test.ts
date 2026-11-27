import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import type { LeadDetail } from "@/lib/crm";
import { describeFollowup, filterLeads, parseTags } from "@/lib/crm";
import { localDay } from "@/lib/dates";
import { planIngest } from "@/lib/ingest";
import { toCandidate } from "@/lib/osm-candidate";
import { createTestDb } from "../support/db";
import { NICHES, node } from "./factory";

const ANA = "00000000-0000-0000-0000-00000000000a";
const BIA = "00000000-0000-0000-0000-00000000000b";

describe("banco: CRM", () => {
  let ctx: Awaited<ReturnType<typeof createTestDb>>;
  let searchId: string;
  let counter = 100;

  const call = async <T>(user: string, sql: string, params: unknown[] = []) =>
    (await ctx.as<{ r: T }>(user, `select ${sql} as r`, params))[0].r;

  async function addBusiness(phone: string) {
    const id = ++counter;
    const element = node({ shop: "car_repair", name: `Oficina ${id}`, phone }, { id, lat: -22 - id / 100 });
    const rows = planIngest([toCandidate(element, NICHES)!], [], {
      ibgeCode: 3304557,
      wantedNiches: ["oficina-mecanica"],
      neighborhoods: [],
      chainReason: () => null,
      hash: (v) => `h:${v}`,
      newId: randomUUID,
    });
    await call(ANA, "save_businesses($1, $2::jsonb)", [searchId, JSON.stringify(rows)]);
    return rows[0].id;
  }

  async function newLead(phone: string) {
    const business = await addBusiness(phone);
    await call(ANA, "add_to_crm(array[$1]::uuid[])", [business]);
    const [row] = await ctx.as<{ id: string }>(ANA, "select id from leads where business_id = $1", [business]);
    return { business, lead: row.id };
  }

  const get = (id: string) => call<LeadDetail>(ANA, "get_lead($1)", [id]);
  const status = (id: string, value: string) => call(ANA, "set_lead_status($1, $2)", [id, value]);
  const send = (business: string) => call(ANA, "register_message($1, 'message_sent', '{}')", [business]);
  const dayPlus = (days: number) => localDay(new Date(Date.now() + days * 86_400_000));

  beforeAll(async () => {
    ctx = await createTestDb();
    await ctx.createUser(ANA);
    await ctx.createUser(BIA);
    await ctx.db.query("insert into niches select * from jsonb_populate_recordset(null::niches, $1::jsonb)", [JSON.stringify(NICHES)]);
    await ctx.db.query("insert into municipalities (ibge_code,name,search_name,uf,region) values (3304557,'Rio','rio','RJ','Sudeste')");
    await ctx.as(ANA, "insert into profiles (user_id, followup_days) values ($1, 4)", [ANA]);
    searchId = await call<string>(ANA, "create_search(3304557, '{\"type\":\"city\"}', '[{\"niche_slug\":\"oficina-mecanica\",\"cache_key\":\"k\"}]')");
  });

  it("cria um único lembrete depois do primeiro envio", async () => {
    const { business, lead } = await newLead("21 98888-0001");
    await send(business);
    let data = await get(lead);
    expect(data).toMatchObject({ status: "contatado", next_action_on: dayPlus(4), next_action_auto: true });

    await send(business); // o follow-up foi feito
    data = await get(lead);
    expect(data.next_action_on).toBeNull();
    await send(business);
    expect((await get(lead)).next_action_on).toBeNull();
  });

  it("a resposta cancela o lembrete automático, mas não uma ação sua", async () => {
    const a = await newLead("21 98888-0002");
    await send(a.business);
    await status(a.lead, "respondeu");
    expect((await get(a.lead)).next_action).toBeNull();

    const b = await newLead("21 98888-0003");
    await ctx.as(ANA, "update leads set next_action = 'Visitar', next_action_on = '2026-12-01' where id = $1", [b.lead]);
    await send(b.business);
    await status(b.lead, "respondeu");
    expect(await get(b.lead)).toMatchObject({ next_action: "Visitar", next_action_on: "2026-12-01" });
  });

  it("controla a venda e a mensalidade", async () => {
    const { lead } = await newLead("21 98888-0004");
    await status(lead, "fechado");
    const closed = await get(lead);
    expect(closed.closed_at).not.toBeNull();
    expect(closed.monthly_ended_at).toBeNull();

    await status(lead, "perdido"); // cancelou a mensalidade
    const lost = await get(lead);
    expect(lost.closed_at).toBe(closed.closed_at);
    expect(lost.monthly_ended_at).not.toBeNull();

    await status(lead, "negociando"); // correção: desfaz a venda
    expect(await get(lead)).toMatchObject({ closed_at: null, monthly_ended_at: null });
  });

  it("registra histórico e notas", async () => {
    const { lead } = await newLead("21 98888-0005");
    await status(lead, "negociando");
    await call(ANA, "add_note($1, 'Prefere ligação')", [lead]);
    const data = await get(lead);
    expect(data.notes.map((n) => n.body)).toEqual(["Prefere ligação"]);
    expect(data.events.map((e) => e.type)).toEqual(["note", "status_changed", "added"]);
    expect(data.events[1].data).toEqual({ from: "novo", to: "negociando" });
    await expect(ctx.as(ANA, "update lead_events set type = 'note'")).rejects.toThrow(/permission denied/);
  });

  it("Não quer contato é definitivo", async () => {
    const { business, lead } = await newLead("21 98888-0006");
    await status(lead, "nao_contatar");
    expect((await get(lead)).business.blocked).toBe(true);
    await expect(status(lead, "novo")).rejects.toThrow(/não pode ser desfeito/);
    await expect(send(business)).rejects.toThrow();
  });

  it("apagar os dados mantém só o bloqueio e impede regravar", async () => {
    const { business, lead } = await newLead("21 98888-0007");
    await call(ANA, "delete_business($1)", [business]);
    expect(await get(lead)).toBeNull();
    expect(await ctx.as(ANA, "select * from business_phones where national = '21988880007'")).toEqual([]);

    const again = await addBusiness("21 98888-0007");
    expect(await ctx.as(ANA, "select * from businesses where id = $1", [again])).toEqual([]);
  });

  it("outro usuário não acessa os leads", async () => {
    const { lead } = await newLead("21 98888-0008");
    expect(await call(BIA, "crm_leads()")).toEqual([]);
    expect(await call(BIA, "get_lead($1)", [lead])).toBeNull();
    await expect(call(BIA, "set_lead_status($1, 'fechado')", [lead])).rejects.toThrow(/não encontrado/);
    await expect(call(BIA, "add_note($1, 'x')", [lead])).rejects.toThrow();
  });

  it("lista os leads com empresa e cidade", async () => {
    const leads = await call<LeadDetail[]>(ANA, "crm_leads()");
    expect(leads[0]).toMatchObject({ city: { name: "Rio", uf: "RJ" } });
    expect(filterLeads(leads, { text: "", status: "nao_contatar", tag: "", dueOnly: false }, localDay())).toHaveLength(1);
  });
});

describe("regras do CRM", () => {
  it("limpa as tags", () => {
    expect(parseTags(" Quente, quente ,, Méier")).toEqual(["quente", "Méier"]);
  });

  it("descreve a próxima ação", () => {
    const text = (date: string | null) =>
      describeFollowup({ next_action: "Ligar", next_action_on: date }, "2026-11-27")?.text;
    expect(text("2026-11-20")).toBe("Ligar (atrasada desde 20/11/2026)");
    expect(text("2026-11-27")).toBe("Ligar (para hoje)");
    expect(text("2026-12-02")).toBe("Ligar (em 02/12/2026)");
    expect(describeFollowup({ next_action: null, next_action_on: null }, "2026-11-27")).toBeNull();
  });
});
