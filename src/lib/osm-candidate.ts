import type { BusinessData, Source } from "./business";
import { matchNiches, type MatchableNiche } from "./niche-match";
import type { OverpassElement } from "./overpass";
import { normalizePhone, type Phone } from "./phone";
import { socialName, toUrl } from "./site-class";

/** Empresa como chega de uma fonte, antes de unificar. */
export interface Candidate extends BusinessData {
  source: Source;
  externalId: string;
  nicheSlugs: string[];
  /** Município, quando a busca não é de um só (fonte CNPJ). */
  ibgeCode?: number;
  /** Motivo de rede calculado pela própria fonte. */
  chainHint?: string | null;
  /** Dados originais guardados junto da origem. */
  raw: object;
}

const first = (tags: Record<string, string>, keys: string[]) =>
  keys.map((k) => tags[k]?.trim()).find(Boolean) ?? null;

const all = (tags: Record<string, string>, keys: string[]) =>
  keys.flatMap((k) => (tags[k] ?? "").split(/[;,|]|\s\/\s/)).map((v) => v.trim()).filter(Boolean);

const PHONE_KEYS = [
  "contact:whatsapp", "whatsapp", "contact:mobile", "mobile", "phone", "contact:phone",
];

function phonesOf(tags: Record<string, string>): Phone[] {
  const byNumber = new Map<string, Phone>();
  const values = all(tags, PHONE_KEYS);
  // Links de WhatsApp também trazem o número.
  for (const key of ["contact:whatsapp", "whatsapp", "website", "contact:website"]) {
    const match = tags[key]?.match(/(?:wa\.me\/|phone=)\+?(\d{10,13})/);
    if (match) values.push(match[1]);
  }
  for (const value of values) {
    const phone = normalizePhone(value);
    if (phone && !byNumber.has(phone.national)) byNumber.set(phone.national, phone);
  }
  // Celulares primeiro.
  return [...byNumber.values()].sort((a, b) => Number(b.isMobile) - Number(a.isMobile));
}

function socialLink(network: "instagram" | "facebook", value: string): string {
  if (toUrl(value) && /[./]/.test(value.replace(/^@/, "")) && value.includes(".com")) return value;
  return `https://www.${network}.com/${value.replace(/^@/, "")}`;
}

/** Estabelecimentos públicos não são clientes. */
const isPublic = (tags: Record<string, string>) =>
  /^(public|government)$/.test(tags["operator:type"] ?? "") || tags.ownership === "public";

/** Converte um elemento da Overpass. Sem nome ou fora do catálogo vira null. */
export function toCandidate(element: OverpassElement, niches: MatchableNiche[]): Candidate | null {
  const tags = element.tags ?? {};
  const name = first(tags, ["name", "brand"]);
  if (!name || isPublic(tags)) return null;
  const nicheSlugs = matchNiches(tags, niches);
  if (nicheSlugs.length === 0) return null;

  let website: string | null = null;
  const links: string[] = [];
  for (const value of all(tags, ["website", "contact:website", "url", "contact:url"])) {
    const url = toUrl(value);
    if (!url) continue;
    if (socialName(url)) links.push(url.href);
    else website ??= url.href;
  }
  for (const network of ["instagram", "facebook"] as const) {
    const value = first(tags, [`contact:${network}`, network]);
    if (value) links.push(socialLink(network, value.split(";")[0].trim()));
  }

  const point = element.center ?? (element.lat !== undefined ? { lat: element.lat, lon: element.lon! } : null);

  return {
    source: "osm",
    externalId: `${element.type}/${element.id}`,
    nicheSlugs,
    name: name.slice(0, 200),
    street: first(tags, ["addr:street", "addr:place"]),
    houseNumber: first(tags, ["addr:housenumber"]),
    complement: first(tags, ["addr:unit"]),
    neighborhood: first(tags, ["addr:suburb", "addr:neighbourhood", "addr:quarter"]),
    postcode: first(tags, ["addr:postcode"]),
    lat: point?.lat ?? null,
    lon: point?.lon ?? null,
    email: first(tags, ["email", "contact:email"])?.split(";")[0].trim() ?? null,
    website,
    links: [...new Set(links)],
    cnpj: tags["ref:vatin"]?.replace(/^BR/, "").replace(/[^0-9A-Z]/g, "") || null,
    openedOn: null,
    phones: phonesOf(tags),
    brand: first(tags, ["brand", "brand:wikidata"]),
    raw: { tags },
  };
}
