import type { Phone } from "./phone";

export const SOURCES = ["osm", "cnpj", "google", "manual"] as const;
export type Source = (typeof SOURCES)[number];

export const SOURCE_LABELS: Record<Source, string> = {
  osm: "OpenStreetMap",
  cnpj: "CNPJ (Receita)",
  google: "Google",
  manual: "Adicionada por você",
};

export const SITE_CLASSES = ["none", "social", "verify", "site"] as const;
export type SiteClass = (typeof SITE_CLASSES)[number];

export const SITE_CLASS_LABELS: Record<SiteClass, string> = {
  none: "Sem site",
  social: "Só redes",
  verify: "Verificar",
  site: "Tem site",
};

export const LEAD_STATUSES = [
  "novo",
  "contatado",
  "respondeu",
  "previa_enviada",
  "negociando",
  "fechado",
  "perdido",
  "nao_contatar",
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  novo: "Novo",
  contatado: "Contatado",
  respondeu: "Respondeu",
  previa_enviada: "Prévia enviada",
  negociando: "Negociando",
  fechado: "Fechado",
  perdido: "Perdido",
  nao_contatar: "Não quer contato",
};

export interface BusinessPhone extends Phone {
  /** Telefone repetido em vários CNPJs: provável contador. */
  accountant?: boolean;
}

export interface ScorePart {
  label: string;
  points: number;
}

/** Dados de uma empresa como chegam de uma fonte ou depois de unificados. */
export interface BusinessData {
  name: string;
  street: string | null;
  houseNumber: string | null;
  complement: string | null;
  neighborhood: string | null;
  postcode: string | null;
  lat: number | null;
  lon: number | null;
  email: string | null;
  website: string | null;
  /** Redes sociais e outros endereços que não são um site próprio. */
  links: string[];
  cnpj: string | null;
  openedOn: string | null;
  phones: BusinessPhone[];
  /** Marca informada pela fonte (OSM: brand ou brand:wikidata). */
  brand: string | null;
  /** E-mail repetido em vários CNPJs: não é da empresa. */
  emailAccountant?: boolean;
}

/** Linha devolvida pelo banco (função business_to_json). */
export interface Business {
  id: string;
  ibge_code: number;
  niche_slug: string;
  name: string;
  street: string | null;
  house_number: string | null;
  complement: string | null;
  neighborhood: string | null;
  postcode: string | null;
  lat: number | null;
  lon: number | null;
  email: string | null;
  email_accountant?: boolean;
  website: string | null;
  links: string[];
  cnpj: string | null;
  opened_on: string | null;
  site_class: SiteClass;
  site_reason: string;
  domain_checked_at: string | null;
  is_chain: boolean;
  chain_reason: string | null;
  not_chain: boolean;
  score: number;
  score_parts: ScorePart[];
  sources: Source[];
  phones: { national: string; is_mobile: boolean; inferred: boolean; accountant: boolean }[];
  external_ids: string[];
  lead: { id: string; status: LeadStatus } | null;
  blocked: boolean;
  /** Código da prévia no ar, se houver. */
  preview_code?: string | null;
  city_name?: string;
  uf?: string;
  geocoded_at?: string | null;
  google_place_id?: string | null;
  created_at: string;
}

export function formatAddress(
  b: Pick<Business, "street" | "house_number" | "complement" | "neighborhood">,
): string {
  const street = [b.street, b.house_number].filter(Boolean).join(", ");
  return [street, b.complement, b.neighborhood].filter(Boolean).join(" - ");
}
