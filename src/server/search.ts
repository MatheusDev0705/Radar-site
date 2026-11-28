import "server-only";
import { createHash, randomUUID } from "node:crypto";
import brands from "@data/redes.json";
import publicBrands from "@data/redes-nsi.json";
import type { Business, SiteClass, Source } from "@/lib/business";
import { createChainDetector } from "@/lib/chains";
import { cityKey } from "@/lib/cnpj/parse";
import { cnpjCandidate, type CnpjRecord } from "@/lib/cnpj/candidate";
import { fromStored, planIngest } from "@/lib/ingest";
import type { NicheRow } from "@/lib/niche-rows";
import { toCandidate, type Candidate } from "@/lib/osm-candidate";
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

/** Lote lido da base do CNPJ a cada chamada. */
export const CNPJ_BATCH = 300;
/** Teto por busca, para a tela continuar leve no celular. */
export const CNPJ_LIMIT = 3000;

function regionKey(region: Region): string {
  if (region.type === "city") return "cidade";
  if (region.type === "state") return `estado:${region.uf}`;
  if (region.type === "neighborhoods") {
    return `bairros:${region.items.map((i) => i.id).sort((a, b) => a - b).join(",")}`;
  }
  return `raio:${region.lat.toFixed(4)},${region.lon.toFixed(4)},${region.meters}`;
}

/**
 * Chave do cache de 7 dias, que evita repetir consultas a serviços externos.
 * A base do CNPJ é do próprio sistema e muda a cada carga: nunca reaproveita.
 */
export const cacheKey = (ibgeCode: number | null, niche: string, region: Region, source: Source) =>
  source === "cnpj"
    ? randomUUID()
    : createHash("sha256")
        .update(`v1|${source}|${ibgeCode ?? ""}|${niche}|${regionKey(region)}`)
        .digest("hex");

export interface SearchRecord {
  id: string;
  ibge_code: number | null;
  niche_slugs: string[];
  region: Region;
  created_at: string;
}

export interface SearchItem {
  id: string;
  niche_slug: string;
  source: Source;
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

/** Busca e os nichos ainda pendentes de uma fonte. */
async function pendingSearch(context: UserContext, searchId: string, source: Source) {
  const loaded = await loadSearch(context, searchId);
  if (!loaded) throw new ApiError(404, "Busca não encontrada.");
  const pending = loaded.items
    .filter((i) => i.source === source && i.status !== "done")
    .map((i) => i.niche_slug);
  return { search: loaded.search, pending };
}

/** Unifica os candidatos com o que já está salvo e grava. */
async function save(
  context: UserContext,
  searchId: string | null,
  candidates: (niches: NicheRow[]) => Candidate[],
  options: { ibgeCodes: number[]; ibgeCode: number; wanted: string[] },
) {
  const { supabase } = context;
  const [nicheResult, neighborhoodResult, storedResult] = await Promise.all([
    supabase.from("niches").select("*").order("sort_order"),
    supabase
      .from("neighborhoods")
      .select("osm_id,name,geometry")
      .in("ibge_code", options.ibgeCodes),
    supabase.rpc("city_businesses", { p_ibge: options.ibgeCodes }),
  ]);
  const niches = unwrap(nicheResult) as NicheRow[];
  const neighborhoods = (
    unwrap(neighborhoodResult) as { osm_id: number; name: string; geometry: Neighborhood["geometry"] }[]
  ).map((n) => ({ id: n.osm_id, name: n.name, geometry: n.geometry }));
  const categoryOf = new Map(niches.map((n) => [n.slug, n.category_slug]));

  const rows = planIngest(candidates(niches), unwrap(storedResult) as Business[], {
    ibgeCode: options.ibgeCode,
    wantedNiches: options.wanted,
    // Contornos de uma cidade só servem para ela.
    neighborhoods: options.ibgeCodes.length === 1 ? neighborhoods : [],
    chainReason: (business, niche) => detectChain(business, categoryOf.get(niche) ?? ""),
    hash: blockHash,
    newId: randomUUID,
  });
  if (rows.length > 0) {
    unwrap(await supabase.rpc("save_businesses", { p_search: searchId, p_businesses: rows }));
  }
  return rows;
}

/**
 * Grava uma empresa digitada por você, unificando com uma que já exista.
 * Devolve null quando ela está na lista de bloqueio.
 */
export async function saveManual(context: UserContext, candidate: Candidate) {
  const ibgeCode = candidate.ibgeCode!;
  const [row] = await save(context, null, () => [candidate], {
    ibgeCodes: [ibgeCode],
    ibgeCode,
    wanted: candidate.nicheSlugs,
  });
  const stored = unwrap(
    await context.supabase.rpc("get_business", { p_id: row.id }),
  ) as Business | null;
  return stored && !stored.blocked ? stored.id : null;
}

export async function ingestElements(
  context: UserContext,
  searchId: string,
  elements: OverpassElement[],
) {
  const { search, pending } = await pendingSearch(context, searchId, "osm");
  if (pending.length === 0 || search.ibge_code === null) return;
  await save(
    context,
    searchId,
    (niches) => elements.map((e) => toCandidate(e, niches)).filter((c) => c !== null),
    { ibgeCodes: [search.ibge_code], ibgeCode: search.ibge_code, wanted: pending },
  );
}

/** Processa um lote da base do CNPJ. O navegador chama até terminar. */
export async function ingestCnpj(context: UserContext, searchId: string, offset: number) {
  const { search, pending } = await pendingSearch(context, searchId, "cnpj");
  if (pending.length === 0) return { processed: offset, done: true };

  const records = unwrap(
    await context.supabase.rpc("cnpj_candidates", {
      p_search: searchId,
      p_neighborhoods:
        search.region.type === "neighborhoods"
          ? search.region.items.map((i) => cityKey(i.name))
          : null,
      p_offset: offset,
      p_limit: CNPJ_BATCH,
    }),
  ) as CnpjRecord[];

  // Sem nenhum resultado, diz se é porque a base ainda não foi carregada.
  if (offset === 0 && records.length === 0) {
    let query = context.supabase.from("cnpj_establishments").select("cnpj").limit(1);
    query =
      search.region.type === "state"
        ? query.eq("uf", search.region.uf)
        : query.eq("ibge_code", search.ibge_code!);
    if ((unwrap(await query) as unknown[]).length === 0) {
      throw new ApiError(
        409,
        "A base do CNPJ ainda não tem empresas deste lugar. Faça a carga (npm run cnpj:carga) ou busque no OpenStreetMap.",
      );
    }
  }

  if (records.length > 0) {
    const ibgeCodes = [...new Set(records.map((r) => r.ibge_code))];
    await save(context, searchId, () => records.map(cnpjCandidate), {
      ibgeCodes,
      ibgeCode: ibgeCodes[0],
      wanted: pending,
    });
  }
  const processed = offset + records.length;
  return {
    processed,
    done: records.length < CNPJ_BATCH || processed >= CNPJ_LIMIT,
    truncated: processed >= CNPJ_LIMIT,
  };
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
      const email = data.emailAccountant ? null : data.email;
      const domain = ownEmailDomain(email);
      const opens = domain ? await domainOpensSite(domain) : false;
      const classification = classifySite({ ...data, email, domainOpensSite: opens });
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
