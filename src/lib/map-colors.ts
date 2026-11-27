import {
  LEAD_STATUSES,
  LEAD_STATUS_LABELS,
  SITE_CLASSES,
  SITE_CLASS_LABELS,
  type Business,
  type LeadStatus,
  type SiteClass,
} from "./business";

export type ColorMode = "site" | "crm";

const SITE_COLORS: Record<SiteClass, string> = {
  none: "#c2410c",
  social: "#f2a93b",
  verify: "#7c3aed",
  site: "#6b7280",
};

const STATUS_COLORS: Record<LeadStatus, string> = {
  novo: "#2563eb",
  contatado: "#7c3aed",
  respondeu: "#db2777",
  previa_enviada: "#0891b2",
  negociando: "#f2a93b",
  fechado: "#15803d",
  perdido: "#6b7280",
  nao_contatar: "#111827",
};

const OUTSIDE_CRM = "#9ca3af";

export function markerColor(b: Business, mode: ColorMode): string {
  if (mode === "site") return SITE_COLORS[b.site_class];
  return b.lead ? STATUS_COLORS[b.lead.status] : OUTSIDE_CRM;
}

export function markerLabel(b: Business, mode: ColorMode): string {
  if (mode === "site") return SITE_CLASS_LABELS[b.site_class];
  return b.lead ? LEAD_STATUS_LABELS[b.lead.status] : "Fora do CRM";
}

export function legend(mode: ColorMode): { label: string; color: string }[] {
  if (mode === "site") {
    return SITE_CLASSES.map((c) => ({ label: SITE_CLASS_LABELS[c], color: SITE_COLORS[c] }));
  }
  return [
    { label: "Fora do CRM", color: OUTSIDE_CRM },
    ...LEAD_STATUSES.map((s) => ({ label: LEAD_STATUS_LABELS[s], color: STATUS_COLORS[s] })),
  ];
}
