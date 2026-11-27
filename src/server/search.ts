import "server-only";
import { createHash, randomUUID } from "node:crypto";
import brands from "@data/redes.json";
import publicBrands from "@data/redes-nsi.json";
import type { Business, SiteClass } from "@/lib/business";
import { createChainDetector } from "@/lib/chains";
import { fromStored, planIngest } from "@/lib/ingest";
import type { NicheRow } from "@/lib/niche-rows";
import { toCandidate } from "@/lib/osm-candidate";
import type { Neighborhood, OverpassElement, Region } from "@/lib/overpass";
import { scoreBusiness } from "@/lib/score";
import { classifySite, ownEmailDomain } from "@/lib/site-class";
import { ApiError, type UserContext } from "./api";
import { unwrap } from "./data";
import { domainOpensSite } from "./domain-check";
import { blockHash } from "./hash";

const detectChain = createChainDetector({
  brands: [...brands.brands, ...publicBrands.brands],
  ignore: brands.ignore,
});

function regionKey(region: Region): string {
  if (region.type === "city") return "cidade";
  if (region.type === "neighborhoods") {
    return `bairros:${region.items.map((i) => i.id).sort((a, b) => a - b).join(",")}`;
  }
  return `raio:${region.lat.toFixed(4)},${region.lon.toFixed(4)},${region.meters}`;
}

export const cacheKey = (ibgeCode: number, niche: string, region: Region) =>
  createHash("sha256").update(`v1|osm|${ibgeCode}|${niche}|${regionKey(region)}`).digest("hex");

export interface SearchRecord {
  id: string;
  ibge_code: number;
  niche_slugs: string[];
  region: Region;
  created_at: string;
}

export interface SearchItem {
  id: string;
  niche_slug: string;
  source: string;
  status: "pending" | "done" | "error";
  found: number;
  error: string | null;
  from_cache: boolean;
  fetched_at: string | null;
}

export async function loadSearch({ supabase }: Pick<UserContext, "supabase">, id: string) {
  const [search, items] = await Promise.all([
    supabase.from("searches").select("*").eq("id", id).maybeSingle(),
    supabase.from("search_items").select("*").eq("search_id", id),
  ]);
  const record = unwrap(search) as SearchRecord | null;
  if (!record) return null;
  return { search: record, items: unwrap(items) as SearchItem[] };
}

export async function ingestElements(
  context: UserContext,
  searchId: string,
  elements: OverpassElement[],
) {
  const { supabase } = context;
  const loaded = await loadSearch(context, searchId);
  if (!loaded) throw new ApiError(404, "Busca não encontrada.");
  const { search, items } = loaded;
  const pending = items.filter((i) => i.status !== "done").map((i) => i.niche_slug);
  if (pending.length === 0) return;

  const [nicheResult, neighborhoodResult, storedResult] = await Promise.all([
    supabase.from("niches").select("*").order("sort_order"),
    supabase
      .from("neighborhoods")
      .select("osm_id,name,geometry")
      .eq("ibge_code", search.ibge_code),
    supabase.rpc("city_businesses", { p_ibge: search.ibge_code }),
  ]);
  const niches = unwrap(nicheResult) as NicheRow[];
  const neighborhoods = (
    unwrap(neighborhoodResult) as { osm_id: number; name: string; geometry: Neighborhood["geometry"] }[]
  ).map((n) => ({ id: n.osm_id, name: n.name, geometry: n.geometry }));
  const categoryOf = new Map(niches.map((n) => [n.slug, n.category_slug]));

  const rows = planIngest(
    elements.map((e) => toCandidate(e, niches)).filter((c) => c !== null),
    unwrap(storedResult) as Business[],
    {
      ibgeCode: search.ibge_code,
      wantedNiches: pending,
      neighborhoods,
      chainReason: (business, niche) => detectChain(business, categoryOf.get(niche) ?? ""),
      hash: blockHash,
      newId: randomUUID,
    },
  );
  if (rows.length > 0) {
    unwrap(await supabase.rpc("save_businesses", { p_search: searchId, p_businesses: rows }));
  }
}

/** Confere alguns domínios de e-mail por vez, para caber no tempo da função. */
export async function verifyDomains({ supabase }: UserContext, searchId: string, batch = 4) {
  const all = unwrap(
    await supabase.rpc("search_businesses", { p_search: searchId }),
  ) as Business[];
  const pending = all.filter((b) => b.site_class === "verify" && !b.domain_checked_at);

  const updated = await Promise.all(
    pending.slice(0, batch).map(async (business) => {
      const data = fromStored(business);
      const domain = ownEmailDomain(data.email);
      const opens = domain ? await domainOpensSite(domain) : false;
      const classification = classifySite({ ...data, domainOpensSite: opens });
      const { score, parts } = scoreBusiness({
        ...data,
        siteClass: classification.siteClass,
        sources: business.sources,
      });
      const changes: {
        site_class: SiteClass;
        site_reason: string;
        domain_checked_at: string;
        score: number;
        score_parts: typeof parts;
      } = {
        site_class: classification.siteClass,
        site_reason: classification.reason,
        domain_checked_at: new Date().toISOString(),
        score,
        score_parts: parts,
      };
      unwrap(await supabase.from("businesses").update(changes).eq("id", business.id));
      return { ...business, ...changes };
    }),
  );
  return { updated, remaining: Math.max(0, pending.length - batch) };
}
