import type { OsmSelector } from "@data/niches/types";
import { normalizeText } from "./text";

export interface MatchableNiche {
  slug: string;
  osm_selectors: OsmSelector[];
  keep_keywords: string[];
}

const tagMatches = (tags: Record<string, string>, key: string, expected: string) => {
  const value = tags[key];
  if (value === undefined) return false;
  // O OSM separa valores múltiplos com ";" (ex.: cuisine=pizza;italian).
  return expected === "*" || value.split(";").some((v) => v.trim() === expected);
};

/** Um seletor é específico quando exige palavra no nome ou mais de uma tag. */
const isSpecific = (s: OsmSelector) => Boolean(s.nameKeywords) || Object.keys(s.tags).length > 1;

function selectorMatches(selector: OsmSelector, tags: Record<string, string>, name: string) {
  return (
    Object.entries(selector.tags).every(([k, v]) => tagMatches(tags, k, v)) &&
    (!selector.nameKeywords || selector.nameKeywords.some((word) => name.includes(word)))
  );
}

/**
 * Nichos de um elemento do OSM, o principal primeiro.
 * Os específicos vencem os genéricos; um genérico continua valendo se o nome
 * tiver uma das palavras de `keep_keywords` ("Funilaria e Mecânica Silva").
 */
export function matchNiches(tags: Record<string, string>, niches: MatchableNiche[]): string[] {
  const name = normalizeText(tags.name ?? "");
  const specific: MatchableNiche[] = [];
  const general: MatchableNiche[] = [];

  for (const niche of niches) {
    const hits = niche.osm_selectors.filter((s) => selectorMatches(s, tags, name));
    if (hits.length === 0) continue;
    (hits.some(isSpecific) ? specific : general).push(niche);
  }
  if (specific.length === 0) return general.map((n) => n.slug);

  const kept = general.filter((n) => n.keep_keywords.some((word) => name.includes(word)));
  return [...specific, ...kept].map((n) => n.slug);
}
