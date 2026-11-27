import type { LeadStatus } from "./business";
import type { EventType } from "./crm";
import { localDay } from "./dates";

export interface DashLead {
  id: string;
  name: string;
  status: LeadStatus;
  setup_price_cents: number;
  monthly_price_cents: number;
  created_at: string;
  status_changed_at: string;
  closed_at: string | null;
  monthly_ended_at: string | null;
  next_action: string | null;
  next_action_on: string | null;
}

export interface DashEvent {
  lead_id: string;
  type: EventType;
  to: LeadStatus | null;
  created_at: string;
}

export interface DashPreviewEvent {
  id: number;
  lead_id: string;
  kind: "visit" | "cta";
  visitor: string;
  created_at: string;
  read_at: string | null;
}

export interface DashData {
  leads: DashLead[];
  events: DashEvent[];
  preview: DashPreviewEvent[];
}

/** Dias no formato aaaa-mm-dd, inclusive. */
export interface Period {
  from: string;
  to: string;
}

const shift = (day: string, days: number) => {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

export const PERIODS = {
  mes: "Este mês",
  "mes-passado": "Mês passado",
  "7": "Últimos 7 dias",
  "30": "Últimos 30 dias",
  ano: "Este ano",
  tudo: "Tudo",
} as const;
export type PeriodKey = keyof typeof PERIODS;

export function periodRange(key: PeriodKey, today: string): Period {
  const monthStart = `${today.slice(0, 7)}-01`;
  switch (key) {
    case "mes":
      return { from: monthStart, to: today };
    case "mes-passado": {
      const end = shift(monthStart, -1);
      return { from: `${end.slice(0, 7)}-01`, to: end };
    }
    case "7":
      return { from: shift(today, -6), to: today };
    case "30":
      return { from: shift(today, -29), to: today };
    case "ano":
      return { from: `${today.slice(0, 4)}-01-01`, to: today };
    case "tudo":
      return { from: "0000-01-01", to: today };
  }
}

const dayOf = (timestamp: string) => localDay(new Date(timestamp));
const within = (timestamp: string, period: Period) => {
  const day = dayOf(timestamp);
  return day >= period.from && day <= period.to;
};

/** Criações fechadas no mês e mensalidades ativas agora. */
export function monthRevenue(leads: DashLead[], today: string) {
  const month = today.slice(0, 7);
  const closed = leads.filter((l) => l.closed_at && dayOf(l.closed_at).startsWith(month));
  const active = leads.filter((l) => l.closed_at && !l.monthly_ended_at && l.monthly_price_cents > 0);
  const setup = closed.reduce((sum, l) => sum + l.setup_price_cents, 0);
  const monthly = active.reduce((sum, l) => sum + l.monthly_price_cents, 0);
  return { setup, setupCount: closed.length, monthly, monthlyCount: active.length, total: setup + monthly };
}

export const goalPercent = (total: number, goal: number) =>
  goal > 0 ? Math.round((total / goal) * 100) : 0;

export const FUNNEL = [
  "novo", "contatado", "respondeu", "previa_enviada", "negociando", "fechado",
] as const satisfies readonly LeadStatus[];

/**
 * Funil dos leads criados no período. `reached` conta quem chegou à etapa ou
 * passou dela; `now`, quem está nela agora; `rate`, a conversão da anterior.
 */
export function funnel(data: Pick<DashData, "leads" | "events">, period: Period) {
  const cohort = data.leads.filter((l) => within(l.created_at, period));
  const rank = (status: LeadStatus | null) => FUNNEL.indexOf(status as (typeof FUNNEL)[number]);
  const furthest = new Map(cohort.map((l) => [l.id, Math.max(0, rank(l.status))]));
  for (const event of data.events) {
    const current = furthest.get(event.lead_id);
    if (current === undefined) continue;
    const reached = event.type === "message_sent" ? rank("contatado") : rank(event.to);
    if (reached > current) furthest.set(event.lead_id, reached);
  }

  const reachedAt = FUNNEL.map((_, i) => [...furthest.values()].filter((v) => v >= i).length);
  return {
    total: cohort.length,
    steps: FUNNEL.map((status, i) => ({
      status,
      reached: reachedAt[i],
      now: cohort.filter((l) => l.status === status).length,
      rate: i === 0 || reachedAt[i - 1] === 0 ? null : Math.round((reachedAt[i] / reachedAt[i - 1]) * 100),
    })),
    lost: cohort.filter((l) => l.status === "perdido").length,
    blocked: cohort.filter((l) => l.status === "nao_contatar").length,
  };
}

/** Eventos que contam como ação sua. */
const OWN_ACTIONS: EventType[] = ["added", "whatsapp_opened", "message_sent", "status_changed", "note"];

/** Tudo o que está parado esperando você. */
export function waiting(data: DashData, alertHours: number, now: Date) {
  const lastAction = new Map<string, number>();
  for (const event of data.events) {
    if (!OWN_ACTIONS.includes(event.type)) continue;
    const time = Date.parse(event.created_at);
    if (time > (lastAction.get(event.lead_id) ?? 0)) lastAction.set(event.lead_id, time);
  }
  const limit = now.getTime() - alertHours * 3_600_000;
  const replies = data.leads
    .filter((l) => l.status === "respondeu")
    .map((l) => ({
      lead: l,
      since: new Date(Math.max(Date.parse(l.status_changed_at), lastAction.get(l.id) ?? 0)),
    }))
    .filter((item) => item.since.getTime() <= limit)
    .sort((a, b) => a.since.getTime() - b.since.getTime());

  const byId = new Map(data.leads.map((l) => [l.id, l]));
  const clicks = data.preview
    .filter((e) => e.kind === "cta" && !e.read_at && byId.has(e.lead_id))
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .map((event) => ({ event, lead: byId.get(event.lead_id)! }));

  const today = localDay(now);
  const followups = data.leads
    .filter(
      (l) => l.next_action_on && l.next_action_on <= today && l.status !== "perdido" && l.status !== "nao_contatar",
    )
    .sort((a, b) => a.next_action_on!.localeCompare(b.next_action_on!));

  return { replies, clicks, followups, total: replies.length + clicks.length + followups.length };
}

/** Os últimos 7 dias, do mais antigo para hoje. */
export function weeklyActivity(data: DashData, today: string) {
  return Array.from({ length: 7 }, (_, i) => {
    const day = shift(today, i - 6);
    const on = (timestamp: string) => dayOf(timestamp) === day;
    return {
      day,
      messages: data.events.filter((e) => e.type === "message_sent" && on(e.created_at)).length,
      previews: data.events.filter((e) => e.type === "preview_created" && on(e.created_at)).length,
      visits: data.preview.filter((e) => e.kind === "visit" && on(e.created_at)).length,
    };
  });
}

export function previewTotals(events: DashPreviewEvent[], period: Period) {
  const inside = events.filter((e) => within(e.created_at, period));
  const visits = inside.filter((e) => e.kind === "visit");
  return {
    visits: visits.length,
    visitors: new Set(visits.map((e) => `${e.lead_id}:${e.visitor}`)).size,
    clicks: inside.length - visits.length,
    last_visit: visits.map((e) => e.created_at).sort().at(-1) ?? null,
  };
}
