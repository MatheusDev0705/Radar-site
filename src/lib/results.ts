import type { Business, SiteClass, Source } from "./business";
import { distanceMeters, type LatLon } from "./geo";
import { normalizeText } from "./text";

export type SortKey = "score" | "name" | "opened" | "distance";

export interface Filters {
  tab: "list" | "chains";
  category: string;
  niche: string;
  siteClasses: SiteClass[];
  mobileOnly: boolean;
  withEmail: boolean;
  source: Source | "";
  openedWithinYears: number;
  neighborhood: string;
  minScore: number;
  hideInCrm: boolean;
  text: string;
  sort: SortKey;
  origin: LatLon | null;
}

export const DEFAULT_FILTERS: Filters = {
  tab: "list",
  category: "",
  niche: "",
  // "Tem site" fica escondido por padrão.
  siteClasses: ["none", "social", "verify"],
  mobileOnly: false,
  withEmail: false,
  source: "",
  openedWithinYears: 0,
  neighborhood: "",
  minScore: 0,
  hideInCrm: false,
  text: "",
  sort: "score",
  origin: null,
};

export const isChain = (b: Business) => b.is_chain && !b.not_chain;

export function distanceFrom(b: Business, origin: LatLon | null): number | null {
  return origin && b.lat !== null && b.lon !== null
    ? distanceMeters(origin, { lat: b.lat, lon: b.lon })
    : null;
}

export function filterBusinesses(
  businesses: Business[],
  filters: Filters,
  categoryOf: (niche: string) => string,
  now = new Date(),
): Business[] {
  const since = new Date(now);
  since.setFullYear(since.getFullYear() - filters.openedWithinYears);
  const words = normalizeText(filters.text).split(" ").filter(Boolean);

  const result = businesses.filter((b) => {
    if (b.blocked) return false;
    if (isChain(b) !== (filters.tab === "chains")) return false;
    if (filters.category && categoryOf(b.niche_slug) !== filters.category) return false;
    if (filters.niche && b.niche_slug !== filters.niche) return false;
    if (!filters.siteClasses.includes(b.site_class)) return false;
    if (filters.mobileOnly && !b.phones.some((p) => p.is_mobile && !p.accountant)) return false;
    if (filters.withEmail && !b.email) return false;
    if (filters.source && !b.sources.includes(filters.source)) return false;
    if (filters.openedWithinYears > 0 && !(b.opened_on && new Date(b.opened_on) >= since)) return false;
    if (filters.neighborhood && b.neighborhood !== filters.neighborhood) return false;
    if (b.score < filters.minScore) return false;
    if (filters.hideInCrm && b.lead) return false;
    if (words.length > 0) {
      const haystack = normalizeText(
        [b.name, b.street, b.neighborhood, b.email, ...b.phones.map((p) => p.national)].join(" "),
      );
      if (!words.every((w) => haystack.includes(w))) return false;
    }
    return true;
  });

  const byName = (a: Business, b: Business) => a.name.localeCompare(b.name, "pt-BR");
  // Quem não tem a informação vai para o fim.
  const nullsLast = (a: number | null, b: number | null) =>
    a === null ? (b === null ? 0 : 1) : b === null ? -1 : a - b;
  const time = (b: Business) => (b.opened_on ? -Date.parse(b.opened_on) : null);

  const compare: Record<SortKey, (a: Business, b: Business) => number> = {
    score: (a, b) => b.score - a.score,
    name: byName,
    opened: (a, b) => nullsLast(time(a), time(b)),
    distance: (a, b) => nullsLast(distanceFrom(a, filters.origin), distanceFrom(b, filters.origin)),
  };
  return result.sort((a, b) => compare[filters.sort](a, b) || byName(a, b));
}
