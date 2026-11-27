import { CATEGORIES } from "@data/niches";
import type { Business } from "@/lib/business";
import { toNicheRows } from "@/lib/niche-rows";
import type { OverpassElement } from "@/lib/overpass";

export const NICHES = toNicheRows(CATEGORIES);

let nextId = 1;
export const node = (tags: Record<string, string>, extra: Partial<OverpassElement> = {}): OverpassElement => ({
  type: "node",
  id: nextId++,
  lat: -22.87,
  lon: -43.28,
  tags,
  ...extra,
});

export const business = (changes: Partial<Business> = {}): Business => ({
  id: `00000000-0000-4000-8000-${String(nextId++).padStart(12, "0")}`,
  ibge_code: 3304557,
  niche_slug: "oficina-mecanica",
  name: "Oficina Teste",
  street: "Rua A",
  house_number: "10",
  complement: null,
  neighborhood: "Méier",
  postcode: null,
  lat: -22.9,
  lon: -43.28,
  email: null,
  website: null,
  links: [],
  cnpj: null,
  opened_on: null,
  site_class: "none",
  site_reason: "Nenhuma fonte indica site.",
  domain_checked_at: null,
  is_chain: false,
  chain_reason: null,
  not_chain: false,
  score: 75,
  score_parts: [],
  sources: ["osm"],
  phones: [{ national: "21987654321", is_mobile: true, inferred: false, accountant: false }],
  external_ids: ["osm:node/1"],
  lead: null,
  blocked: false,
  created_at: "2026-11-27T12:00:00Z",
  ...changes,
});
