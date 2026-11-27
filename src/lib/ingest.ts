import type { Business, BusinessData, Source } from "./business";
import { isSameBusiness, mergeBusiness, type Matchable } from "./dedupe";
import { pointInPolygons } from "./geo";
import type { Candidate } from "./osm-candidate";
import type { Neighborhood } from "./overpass";
import { scoreBusiness } from "./score";
import { classifySite, ownEmailDomain } from "./site-class";
import { normalizeText } from "./text";

export interface IngestContext {
  ibgeCode: number;
  /** Nichos pedidos na busca: o que não for deles é ignorado. */
  wantedNiches: string[];
  neighborhoods: Neighborhood[];
  chainReason: (business: { name: string; brand: string | null }, niche: string) => string | null;
  hash: (value: string) => string;
  newId: () => string;
}

/** Formato aceito pela função save_businesses do banco. */
export type SaveRow = ReturnType<typeof toRow>;

interface Entry {
  id: string;
  nicheSlug: string;
  data: Matchable;
  stored: Business | null;
  matchedNiches: Set<string>;
  newSources: { source: Source; external_id: string; data: object }[];
  touched: boolean;
}

export function fromStored(b: Business): Matchable {
  return {
    name: b.name,
    street: b.street,
    houseNumber: b.house_number,
    complement: b.complement,
    neighborhood: b.neighborhood,
    postcode: b.postcode,
    lat: b.lat,
    lon: b.lon,
    email: b.email,
    website: b.website,
    links: b.links,
    cnpj: b.cnpj,
    openedOn: b.opened_on,
    phones: b.phones.map((p) => ({
      national: p.national,
      isMobile: p.is_mobile,
      inferred: p.inferred,
      accountant: p.accountant,
    })),
    // A marca não é guardada; o motivo de rede já salvo é preservado.
    brand: null,
    externalIds: b.external_ids,
  };
}

function toRow(entry: Entry, context: IngestContext) {
  const { data, stored } = entry;
  const sources = [...new Set(data.externalIds.map((id) => id.split(":")[0] as Source))].sort();

  // O resultado da conferência do domínio vale enquanto o e-mail não mudar.
  const checked =
    stored?.domain_checked_at && ownEmailDomain(stored.email) === ownEmailDomain(data.email)
      ? stored.domain_checked_at
      : null;
  const classification = classifySite({
    website: data.website,
    links: data.links,
    email: data.email,
    domainOpensSite: checked ? stored!.site_class === "site" && !stored!.website : null,
  });
  const chain = context.chainReason(data, entry.nicheSlug) ?? stored?.chain_reason ?? null;
  const { score, parts } = scoreBusiness({
    ...data,
    siteClass: classification.siteClass,
    sources,
  });

  return {
    id: entry.id,
    ibge_code: context.ibgeCode,
    niche_slug: entry.nicheSlug,
    name: data.name,
    street: data.street,
    house_number: data.houseNumber,
    complement: data.complement,
    neighborhood: data.neighborhood,
    postcode: data.postcode,
    lat: data.lat,
    lon: data.lon,
    email: data.email,
    website: data.website,
    links: data.links,
    cnpj: data.cnpj,
    opened_on: data.openedOn,
    site_class: classification.siteClass,
    site_reason: classification.reason,
    domain_checked_at: checked,
    is_chain: chain !== null,
    chain_reason: chain,
    score,
    score_parts: parts,
    sources,
    phones: data.phones.map((p) => ({
      national: p.national,
      is_mobile: p.isMobile,
      inferred: p.inferred,
      accountant: Boolean(p.accountant),
      hash: context.hash(`phone:${p.national}`),
    })),
    new_sources: entry.newSources.map((s) => ({
      ...s,
      hash: context.hash(`${s.source}:${s.external_id}`),
    })),
    niche_slugs: [...entry.matchedNiches],
  };
}

function withNeighborhood<T extends BusinessData>(data: T, neighborhoods: Neighborhood[]): T {
  // O mesmo bairro escrito sem acento ("Meier") assume a grafia oficial.
  if (data.neighborhood) {
    const typed = normalizeText(data.neighborhood);
    const official = neighborhoods.find((n) => normalizeText(n.name) === typed);
    return official ? { ...data, neighborhood: official.name } : data;
  }
  if (data.lat === null || data.lon === null) return data;
  const point = { lat: data.lat, lon: data.lon };
  const found = neighborhoods.find((n) => pointInPolygons(point, n.geometry));
  return found ? { ...data, neighborhood: found.name } : data;
}

/** Unifica as empresas recebidas entre si e com as já salvas na cidade. */
export function planIngest(candidates: Candidate[], stored: Business[], context: IngestContext) {
  const entries: Entry[] = stored.map((b) => ({
    id: b.id,
    nicheSlug: b.niche_slug,
    data: fromStored(b),
    stored: b,
    matchedNiches: new Set(),
    newSources: [],
    touched: false,
  }));
  const byExternalId = new Map<string, Entry>();
  for (const entry of entries) {
    for (const id of entry.data.externalIds) byExternalId.set(id, entry);
  }

  for (const candidate of candidates) {
    const wanted = candidate.nicheSlugs.filter((n) => context.wantedNiches.includes(n));
    if (wanted.length === 0) continue;

    const externalId = `osm:${candidate.externalId}`;
    const incoming: Matchable = {
      ...withNeighborhood(candidate, context.neighborhoods),
      externalIds: [externalId],
    };
    const known = byExternalId.get(externalId);
    let entry = known ?? entries.find((e) => isSameBusiness(e.data, incoming));

    if (entry) {
      entry.data = mergeBusiness(entry.data, incoming, Boolean(known));
    } else {
      entry = {
        id: context.newId(),
        nicheSlug: wanted[0],
        data: incoming,
        stored: null,
        matchedNiches: new Set(),
        newSources: [],
        touched: false,
      };
      entries.push(entry);
    }
    byExternalId.set(externalId, entry);
    entry.touched = true;
    wanted.forEach((n) => entry.matchedNiches.add(n));
    entry.newSources.push({
      source: "osm",
      external_id: candidate.externalId,
      data: { tags: candidate.tags },
    });
  }

  return entries.filter((e) => e.touched).map((e) => toRow(e, context));
}
