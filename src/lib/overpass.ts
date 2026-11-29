import { z } from "./zod";
import type { OsmSelector } from "@data/niches/types";
import { assembleRings, simplifyRing, type MultiPolygon, type Ring } from "./geo";

export const regionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("city") }),
  // Estado inteiro: só na fonte CNPJ.
  z.object({ type: z.literal("state"), uf: z.string().regex(/^[A-Z]{2}$/) }),
  z.object({
    type: z.literal("neighborhoods"),
    items: z
      .array(z.object({ id: z.number().int().positive(), name: z.string().max(120) }))
      .min(1, "Escolha ao menos um bairro.")
      .max(30, "Escolha até 30 bairros."),
  }),
  z.object({
    type: z.literal("radius"),
    lat: z.number().min(-34).max(6),
    lon: z.number().min(-74).max(-28),
    meters: z.number().int().min(100).max(20_000),
  }),
]);
export type Region = z.infer<typeof regionSchema>;

export function describeRegion(region: Region): string {
  if (region.type === "city") return "Cidade inteira";
  if (region.type === "state") return `Estado inteiro (${region.uf})`;
  if (region.type === "neighborhoods") return region.items.map((i) => i.name).join(", ");
  const km = (region.meters / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  return `Raio de ${km} km`;
}

// Consulta ----------------------------------------------------------------------

const ACCENTS: Record<string, string[]> = {
  a: ["a", "á", "à", "â", "ã", "Á", "À", "Â", "Ã"],
  e: ["e", "é", "ê", "É", "Ê"],
  i: ["i", "í", "Í"],
  o: ["o", "ó", "ô", "õ", "Ó", "Ô", "Õ"],
  u: ["u", "ú", "ü", "Ú", "Ü"],
  c: ["c", "ç", "Ç"],
};

/** Expressão que acha a palavra com ou sem acento. */
export function accentRegex(keyword: string): string {
  return [...keyword]
    .map((char) => {
      if (ACCENTS[char]) return `(${ACCENTS[char].join("|")})`;
      return /[a-z0-9 ]/.test(char) ? char : `[${char === "-" ? "-" : `\\${char}`}]`;
    })
    .join("");
}

const quote = (text: string) => `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

/** Tags cujo valor costuma vir em lista separada por ";". */
const LIST_KEYS = new Set(["cuisine", "sport"]);

function clause(selector: OsmSelector): string {
  const tags = Object.entries(selector.tags).map(([key, value]) => {
    if (value === "*") return `[${quote(key)}]`;
    if (LIST_KEYS.has(key)) return `[${quote(key)}~${quote(`(^|;) *${value} *($|;)`)}]`;
    return `[${quote(key)}=${quote(value)}]`;
  });
  const name = selector.nameKeywords
    ? `["name"~${quote(selector.nameKeywords.map(accentRegex).join("|"))},i]`
    : "";
  return tags.join("") + name;
}

/** Filtros únicos para todos os nichos pedidos, sem consultas redundantes. */
export function overpassFilters(selectors: OsmSelector[]): string[] {
  // Um seletor sem palavra no nome já traz tudo o que o mesmo com palavra traria.
  const broad = new Set(selectors.filter((s) => !s.nameKeywords).map((s) => clause(s)));
  const filters = selectors
    .filter((s) => !s.nameKeywords || !broad.has(clause({ tags: s.tags })))
    .map(clause);
  return [...new Set(filters)];
}

export interface QueryOptions {
  filters: string[];
  region: Region;
  ibgeCode: number;
  timeoutSeconds: number;
  /** Contorno do IBGE, usado quando o município não é achado pelo código. */
  fallbackPolygon?: Ring;
}

export function buildSearchQuery(options: QueryOptions): string {
  const { filters, region, ibgeCode, timeoutSeconds, fallbackPolygon } = options;
  const head = `[out:json][timeout:${timeoutSeconds}];`;
  let setup = "";
  let scope: string;

  if (region.type === "state") {
    throw new Error("A busca no estado inteiro só vale para a fonte CNPJ.");
  }
  if (region.type === "radius") {
    scope = `(around:${region.meters},${region.lat},${region.lon})`;
  } else if (region.type === "neighborhoods") {
    setup = `rel(id:${region.items.map((i) => i.id).join(",")});map_to_area->.search;`;
    scope = "(area.search)";
  } else if (fallbackPolygon) {
    const points = fallbackPolygon.map(([lon, lat]) => `${lat} ${lon}`).join(" ");
    scope = `(poly:"${points}")`;
  } else {
    // "out ids" confirma que o município foi achado.
    setup = `rel["boundary"="administrative"]["IBGE:GEOCODIGO"="${ibgeCode}"]->.city;.city out ids;.city map_to_area->.search;`;
    scope = "(area.search)";
  }

  return `${head}${setup}(${filters.map((f) => `nwr${f}${scope};`).join("")});out center tags;`;
}

export function buildNeighborhoodQuery(ibgeCode: number, timeoutSeconds: number): string {
  return (
    `[out:json][timeout:${timeoutSeconds}];` +
    `rel["boundary"="administrative"]["IBGE:GEOCODIGO"="${ibgeCode}"];map_to_area->.city;` +
    // No Brasil os bairros usam admin_level 10.
    `rel(area.city)["boundary"="administrative"]["admin_level"="10"];out geom;`
  );
}

// Resposta ----------------------------------------------------------------------

export interface OverpassElement {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
  members?: { type: string; role: string; geometry?: ({ lat: number; lon: number } | null)[] }[];
}

export interface OverpassResponse {
  elements: OverpassElement[];
  remark?: string;
}

export interface Neighborhood {
  id: number;
  name: string;
  geometry: MultiPolygon;
}

/** Bairros com o contorno simplificado (cerca de 10 m de tolerância). */
export function parseNeighborhoods(elements: OverpassElement[]): Neighborhood[] {
  return elements.flatMap((element) => {
    const name = element.tags?.name?.trim();
    if (element.type !== "relation" || !name || !element.members) return [];
    const segments = element.members
      .filter((m) => m.type === "way" && m.role !== "inner" && m.geometry)
      .map((m) =>
        m.geometry!.filter((p) => p !== null).map((p): [number, number] => [p.lon, p.lat]),
      );
    const geometry = assembleRings(segments).map((ring) => [
      simplifyRing(ring, 0.0001).map(([x, y]): [number, number] => [
        Number(x.toFixed(5)),
        Number(y.toFixed(5)),
      ]),
    ]);
    return geometry.length > 0 ? [{ id: element.id, name, geometry }] : [];
  });
}

// Chamada -----------------------------------------------------------------------

export class OverpassError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = "OverpassError";
  }
}

const TOO_SLOW = "A busca demorou demais. Tente um bairro menor ou clique em Tentar de novo.";
const BUSY = "O servidor do OpenStreetMap está lotado. Espere um minuto e clique em Tentar de novo.";

export interface RunOptions {
  endpoint: string;
  query: string;
  timeoutSeconds: number;
  signal?: AbortSignal;
  /** Chamado antes de cada nova tentativa. */
  onRetry?: (attempt: number, waitSeconds: number) => void;
  /** Esperas entre tentativas, em segundos. */
  delays?: number[];
  fetchFn?: typeof fetch;
}

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });

async function attempt(options: RunOptions): Promise<OverpassResponse> {
  const { endpoint, query, timeoutSeconds, signal, fetchFn = fetch } = options;
  const limit = AbortSignal.timeout((timeoutSeconds + 20) * 1000);
  let response: Response;
  let body: string;
  try {
    response = await fetchFn(endpoint, {
      method: "POST",
      body: new URLSearchParams({ data: query }),
      signal: signal ? AbortSignal.any([signal, limit]) : limit,
    });
    body = await response.text();
  } catch (error) {
    if (signal?.aborted) throw error;
    if (limit.aborted) throw new OverpassError(TOO_SLOW, true);
    throw new OverpassError(
      "Não deu para falar com o OpenStreetMap. Confira sua internet e clique em Tentar de novo.",
      true,
    );
  }

  if (response.status === 429) {
    throw new OverpassError(
      "Muitas consultas seguidas. Espere um minuto e clique em Tentar de novo.",
      true,
    );
  }
  if (response.status === 504 || response.status === 502 || response.status === 503) {
    throw new OverpassError(BUSY, true);
  }
  if (!response.ok) {
    throw new OverpassError(
      `O OpenStreetMap recusou a consulta (erro ${response.status}). Confira o endereço da Overpass em Ajustes.`,
      false,
    );
  }

  let data: OverpassResponse;
  try {
    data = JSON.parse(body) as OverpassResponse;
    if (!Array.isArray(data.elements)) throw new Error();
  } catch {
    throw new OverpassError(BUSY, true);
  }
  // Com status 200, um "runtime error" indica resultado incompleto.
  if (data.remark && /runtime error/i.test(data.remark)) {
    throw new OverpassError(TOO_SLOW, true);
  }
  return data;
}

/** Faz uma consulta, repetindo com espera crescente quando o servidor está cheio. */
export async function runOverpass(options: RunOptions): Promise<OverpassResponse> {
  const delays = options.delays ?? [15, 30, 60];
  for (let i = 0; ; i++) {
    try {
      return await attempt(options);
    } catch (error) {
      if (!(error instanceof OverpassError) || !error.retryable || i >= delays.length) throw error;
      options.onRetry?.(i + 2, delays[i]);
      await wait(delays[i] * 1000, options.signal);
    }
  }
}
