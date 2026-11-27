import { describe, expect, it } from "vitest";
import {
  funnel,
  goalPercent,
  monthRevenue,
  periodRange,
  previewTotals,
  waiting,
  weeklyActivity,
  type DashData,
  type DashLead,
} from "@/lib/dashboard";
import { createTestDb } from "../support/db";

const TODAY = "2026-11-27";
const NOW = new Date("2026-11-27T15:00:00Z");

const lead = (id: string, changes: Partial<DashLead> = {}): DashLead => ({
  id,
  name: id,
  status: "novo",
  setup_price_cents: 80000,
  monthly_price_cents: 9000,
  created_at: "2026-11-10T12:00:00Z",
  status_changed_at: "2026-11-10T12:00:00Z",
  closed_at: null,
  monthly_ended_at: null,
  next_action: null,
  next_action_on: null,
  ...changes,
});

const data = (changes: Partial<DashData>): DashData => ({ leads: [], events: [], preview: [], ...changes });

describe("painel", () => {
  it("calcula os períodos", () => {
    expect(periodRange("mes", TODAY)).toEqual({ from: "2026-11-01", to: TODAY });
    expect(periodRange("mes-passado", TODAY)).toEqual({ from: "2026-10-01", to: "2026-10-31" });
    expect(periodRange("7", TODAY).from).toBe("2026-11-21");
    expect(periodRange("30", "2026-03-01").from).toBe("2026-01-31");
  });

  it("separa criações do mês e mensalidades ativas", () => {
    const revenue = monthRevenue(
      [
        lead("novo", { status: "fechado", closed_at: "2026-11-05T12:00:00Z" }),
        lead("antigo", { status: "fechado", closed_at: "2026-09-05T12:00:00Z" }),
        lead("cancelou", { status: "perdido", closed_at: "2026-11-02T12:00:00Z", monthly_ended_at: "2026-11-20T12:00:00Z" }),
        // 31/10 às 23h em Brasília ainda é outubro.
        lead("outubro", { status: "fechado", closed_at: "2026-11-01T02:00:00Z" }),
        lead("aberto"),
      ],
      TODAY,
    );
    expect(revenue).toEqual({ setup: 160000, setupCount: 2, monthly: 27000, monthlyCount: 3, total: 187000 });
    expect(goalPercent(revenue.total, 374000)).toBe(50);
    expect(goalPercent(100, 0)).toBe(0);
  });

  it("monta o funil com quem chegou a cada etapa", () => {
    const result = funnel(
      data({
        leads: [
          lead("a", { status: "fechado" }),
          lead("b", { status: "perdido" }),
          lead("c", { status: "contatado" }),
          lead("d"),
          lead("fora", { created_at: "2026-10-01T12:00:00Z", status: "fechado" }),
        ],
        events: [{ lead_id: "b", type: "status_changed", to: "respondeu", created_at: "2026-11-11T12:00:00Z" }],
      }),
      periodRange("mes", TODAY),
    );
    expect(result.total).toBe(4);
    expect(result.steps.map((s) => s.reached)).toEqual([4, 3, 2, 1, 1, 1]);
    expect(result.steps.map((s) => s.rate)).toEqual([null, 75, 67, 50, 100, 100]);
    expect(result.steps.map((s) => s.now)).toEqual([1, 1, 0, 0, 0, 1]);
    expect(result.lost).toBe(1);
  });

  it("junta o que espera por você", () => {
    const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000).toISOString();
    const result = waiting(
      data({
        leads: [
          lead("parado", { status: "respondeu", status_changed_at: hoursAgo(30) }),
          lead("anotado", { status: "respondeu", status_changed_at: hoursAgo(30) }),
          lead("recente", { status: "respondeu", status_changed_at: hoursAgo(2) }),
          lead("vencido", { next_action_on: "2026-11-26" }),
          lead("hoje", { next_action_on: TODAY }),
          lead("futuro", { next_action_on: "2026-11-28" }),
          lead("perdido", { status: "perdido", next_action_on: "2026-11-01" }),
        ],
        events: [{ lead_id: "anotado", type: "note", to: null, created_at: hoursAgo(1) }],
        preview: [
          { id: 1, lead_id: "futuro", kind: "cta", visitor: "v", created_at: hoursAgo(1), read_at: null },
          { id: 2, lead_id: "futuro", kind: "cta", visitor: "v", created_at: hoursAgo(1), read_at: hoursAgo(0) },
        ],
      }),
      24,
      NOW,
    );
    expect(result.replies.map((r) => r.lead.id)).toEqual(["parado"]);
    expect(result.followups.map((l) => l.id)).toEqual(["vencido", "hoje"]);
    expect(result.clicks.map((c) => c.event.id)).toEqual([1]);
    expect(result.total).toBe(4);
  });

  it("conta a atividade da semana e as prévias", () => {
    const source = data({
      events: [
        { lead_id: "a", type: "message_sent", to: null, created_at: "2026-11-27T12:00:00Z" },
        { lead_id: "a", type: "preview_created", to: null, created_at: "2026-11-21T12:00:00Z" },
        { lead_id: "a", type: "message_sent", to: null, created_at: "2026-11-01T12:00:00Z" },
      ],
      preview: [
        { id: 1, lead_id: "a", kind: "visit", visitor: "v", created_at: "2026-11-27T12:00:00Z", read_at: null },
        { id: 2, lead_id: "a", kind: "visit", visitor: "v", created_at: "2026-11-27T13:00:00Z", read_at: null },
      ],
    });
    const week = weeklyActivity(source, TODAY);
    expect(week).toHaveLength(7);
    expect(week[0]).toEqual({ day: "2026-11-21", messages: 0, previews: 1, visits: 0 });
    expect(week[6]).toEqual({ day: TODAY, messages: 1, previews: 0, visits: 2 });
    expect(previewTotals(source.preview, periodRange("7", TODAY))).toMatchObject({ visits: 2, visitors: 1, clicks: 0 });
  });

  it("o banco devolve só os dados de quem pede", async () => {
    const ctx = await createTestDb();
    const user = await ctx.createUser("00000000-0000-0000-0000-00000000000a");
    const [row] = await ctx.as<{ r: DashData }>(user, "select dashboard_data() as r");
    expect(row.r).toEqual({ leads: [], events: [], preview: [] });
    await expect(ctx.as(null, "select dashboard_data()")).rejects.toThrow(/permission denied/);
  });
});
