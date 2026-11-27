import { LEAD_STATUS_LABELS, type Business, type LeadStatus } from "./business";
import { normalizeText } from "./text";
import { formatDate } from "./dates";

export interface Lead {
  id: string;
  business_id: string;
  status: LeadStatus;
  setup_price_cents: number;
  monthly_price_cents: number;
  next_action: string | null;
  next_action_on: string | null;
  tags: string[];
  first_contact_at: string | null;
  status_changed_at: string;
  closed_at: string | null;
  monthly_ended_at: string | null;
  created_at: string;
  updated_at: string;
  business: Business;
  city: { name: string; uf: string };
}

export type EventType =
  | "added" | "whatsapp_opened" | "message_sent" | "status_changed" | "note"
  | "preview_created" | "preview_opened" | "cta_clicked";

export interface LeadEvent {
  id: number;
  type: EventType;
  data: { from?: LeadStatus; to?: LeadStatus; text?: string; variant?: number };
  created_at: string;
}

export interface LeadDetail extends Lead {
  notes: { id: number; body: string; created_at: string }[];
  events: LeadEvent[];
}

export function describeEvent(event: LeadEvent): string {
  switch (event.type) {
    case "added":
      return "Adicionada ao CRM";
    case "whatsapp_opened":
      return "WhatsApp aberto";
    case "message_sent":
      return "Mensagem enviada";
    case "status_changed":
      return `Status: ${LEAD_STATUS_LABELS[event.data.from!]} → ${LEAD_STATUS_LABELS[event.data.to!]}`;
    case "note":
      return "Nota adicionada";
    case "preview_created":
      return "Prévia criada";
    case "preview_opened":
      return "Prévia aberta";
    case "cta_clicked":
      return "Clicou em “Quero esse site”";
  }
}

export type FollowupState = "overdue" | "today" | "future" | null;

/** `today` no formato aaaa-mm-dd. */
export function followupState(date: string | null, today: string): FollowupState {
  if (!date) return null;
  return date < today ? "overdue" : date === today ? "today" : "future";
}

export function describeFollowup(lead: Pick<Lead, "next_action" | "next_action_on">, today: string) {
  const state = followupState(lead.next_action_on, today);
  if (!lead.next_action && !state) return null;
  const when =
    state === "overdue" ? `atrasada desde ${formatDate(lead.next_action_on!)}`
    : state === "today" ? "para hoje"
    : state === "future" ? `em ${formatDate(lead.next_action_on!)}`
    : "sem data";
  return { state, text: `${lead.next_action || "Próxima ação"} (${when})` };
}

export function parseTags(input: string): string[] {
  const unique = new Map(
    input
      .split(",")
      .map((t) => t.trim().slice(0, 30))
      .filter(Boolean)
      .map((t) => [normalizeText(t), t]),
  );
  return [...unique.values()].slice(0, 12);
}

export interface LeadFilters {
  text: string;
  status: LeadStatus | "";
  tag: string;
  dueOnly: boolean;
}

export function filterLeads(leads: Lead[], filters: LeadFilters, today: string): Lead[] {
  const words = normalizeText(filters.text).split(" ").filter(Boolean);
  return leads.filter((lead) => {
    if (filters.status && lead.status !== filters.status) return false;
    if (filters.tag && !lead.tags.includes(filters.tag)) return false;
    if (filters.dueOnly && !["overdue", "today"].includes(followupState(lead.next_action_on, today) ?? "")) {
      return false;
    }
    const haystack = normalizeText(
      [lead.business.name, lead.business.neighborhood, lead.city.name, ...lead.tags,
        ...lead.business.phones.map((p) => p.national)].join(" "),
    );
    return words.every((w) => haystack.includes(w));
  });
}
