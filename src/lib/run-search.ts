import type { OsmSelector } from "@data/niches/types";
import type { Ring } from "./geo";
import {
  buildSearchQuery,
  overpassFilters,
  runOverpass,
  type OverpassElement,
  type Region,
} from "./overpass";
import { simplifyRing } from "./geo";

export interface SearchPlan {
  ibgeCode: number;
  region: Region;
  selectors: OsmSelector[];
  endpoint: string;
  timeoutSeconds: number;
}

/** Linha que só confirma que o município foi achado ("out ids"). */
const isCityMarker = (e: OverpassElement) =>
  e.type === "relation" && !e.tags && !e.center;

/** Maior contorno do município no IBGE, simplificado para caber na consulta. */
export function fallbackRing(geojson: {
  features: { geometry: { type: string; coordinates: unknown } }[];
}): Ring {
  const { type, coordinates } = geojson.features[0].geometry;
  const polygons = (type === "Polygon" ? [coordinates] : coordinates) as Ring[][];
  let ring = polygons.map((p) => p[0]).sort((a, b) => b.length - a.length)[0];
  for (let tolerance = 0.001; ring.length > 150; tolerance *= 2) {
    ring = simplifyRing(ring, tolerance);
  }
  return ring;
}

/** Consulta a Overpass para a busca inteira e devolve só as empresas. */
export async function fetchSearchElements(
  plan: SearchPlan,
  options: {
    signal?: AbortSignal;
    onStatus: (text: string) => void;
    loadBoundary: () => Promise<Parameters<typeof fallbackRing>[0]>;
    delays?: number[];
    fetchFn?: typeof fetch;
  },
): Promise<OverpassElement[]> {
  const filters = overpassFilters(plan.selectors);
  const run = async (fallbackPolygon?: Ring) => {
    options.onStatus("OpenStreetMap: consultando…");
    return runOverpass({
      endpoint: plan.endpoint,
      timeoutSeconds: plan.timeoutSeconds,
      query: buildSearchQuery({ ...plan, filters, fallbackPolygon }),
      signal: options.signal,
      delays: options.delays,
      fetchFn: options.fetchFn,
      onRetry: (attempt, seconds) =>
        options.onStatus(
          `OpenStreetMap: servidor ocupado. Tentativa ${attempt} em ${seconds} segundos…`,
        ),
    });
  };

  let { elements } = await run();
  if (plan.region.type === "city" && !elements.some(isCityMarker)) {
    options.onStatus("Usando o contorno do IBGE…");
    elements = (await run(fallbackRing(await options.loadBoundary()))).elements;
  }
  return elements.filter((e) => !isCityMarker(e));
}
