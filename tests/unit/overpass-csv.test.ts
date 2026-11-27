import { describe, expect, it, vi } from "vitest";
import { businessesToCsv, toCsv } from "@/lib/csv";
import { formatDate, localDay } from "@/lib/dates";
import { assembleRings, pointInPolygons, type Ring } from "@/lib/geo";
import { searchLinks, whatsappUrl } from "@/lib/links";
import {
  OverpassError,
  accentRegex,
  buildSearchQuery,
  overpassFilters,
  parseNeighborhoods,
  runOverpass,
} from "@/lib/overpass";
import { DEFAULT_FILTERS, filterBusinesses } from "@/lib/results";
import { fallbackRing, fetchSearchElements } from "@/lib/run-search";
import { NICHES, business } from "./factory";

const selectors = (...slugs: string[]) =>
  NICHES.filter((n) => slugs.includes(n.slug)).flatMap((n) => n.osm_selectors);

describe("consulta à Overpass", () => {
  it("acha palavras com ou sem acento", () => {
    const regex = new RegExp(accentRegex("eletric"), "i");
    for (const name of ["Elétrica", "ELETRICA", "auto elétrica"]) expect(name).toMatch(regex);
  });

  it("não repete filtros já cobertos", () => {
    expect(overpassFilters(selectors("oficina-mecanica", "auto-eletrica"))).toEqual([
      '["shop"="car_repair"]',
    ]);
    expect(overpassFilters(selectors("auto-eletrica"))[0]).toContain('["name"~');
  });

  const base = { filters: ['["shop"="tyres"]'], ibgeCode: 3304557, timeoutSeconds: 60 };

  it("monta a busca por cidade, bairro, raio e contorno", () => {
    expect(buildSearchQuery({ ...base, region: { type: "city" } })).toContain('["IBGE:GEOCODIGO"="3304557"]');
    expect(
      buildSearchQuery({ ...base, region: { type: "neighborhoods", items: [{ id: 1, name: "a" }, { id: 2, name: "b" }] } }),
    ).toContain("rel(id:1,2);map_to_area->.search;");
    expect(
      buildSearchQuery({ ...base, region: { type: "radius", lat: -22.9, lon: -43.2, meters: 1500 } }),
    ).toContain('nwr["shop"="tyres"](around:1500,-22.9,-43.2);');
    expect(
      buildSearchQuery({ ...base, region: { type: "city" }, fallbackPolygon: [[-43, -22], [-44, -23]] }),
    ).toContain('(poly:"-22 -43 -23 -44")');
  });

  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
  const run = (fetchFn: typeof fetch, onRetry = () => {}) =>
    runOverpass({ endpoint: "https://x.test", query: "q", timeoutSeconds: 10, delays: [0, 0], fetchFn, onRetry });

  it("tenta de novo em 429 e 504", async () => {
    const fetchFn = vi.fn()
      .mockResolvedValueOnce(reply(429, {}))
      .mockResolvedValueOnce(reply(504, {}))
      .mockResolvedValueOnce(reply(200, { elements: [] }));
    const onRetry = vi.fn();
    await expect(run(fetchFn, onRetry)).resolves.toEqual({ elements: [] });
    expect(onRetry).toHaveBeenCalledTimes(2);
  });

  it("desiste com uma mensagem que diz o que fazer", async () => {
    const slow = vi.fn(async () => reply(200, { elements: [], remark: "runtime error: Query timed out" }));
    await expect(run(slow)).rejects.toThrow("Tente um bairro menor ou clique em Tentar de novo.");
    expect(slow).toHaveBeenCalledTimes(3);
  });

  it("não insiste quando a consulta é recusada", async () => {
    const refused = vi.fn(async () => reply(400, {}));
    await expect(run(refused)).rejects.toBeInstanceOf(OverpassError);
    expect(refused).toHaveBeenCalledTimes(1);
  });

  it("usa o contorno do IBGE quando o município não é achado", async () => {
    const fetchFn = vi.fn()
      .mockResolvedValueOnce(reply(200, { elements: [] }))
      .mockResolvedValueOnce(reply(200, { elements: [{ type: "node", id: 1, tags: {} }] }));
    const loadBoundary = vi.fn(async () => ({
      features: [{ geometry: { type: "Polygon", coordinates: [[[-43, -22], [-43, -23], [-44, -23], [-43, -22]]] } }],
    }));
    const elements = await fetchSearchElements(
      { ibgeCode: 1, region: { type: "city" }, selectors: selectors("borracharia"), endpoint: "https://x.test", timeoutSeconds: 10 },
      { onStatus: () => {}, loadBoundary, fetchFn },
    );
    expect(elements).toHaveLength(1);
    expect(loadBoundary).toHaveBeenCalledOnce();
  });

  it("reduz o contorno para caber na consulta", () => {
    const circle: Ring = Array.from({ length: 2000 }, (_, i) => [Math.cos((i / 1999) * 6.2832), Math.sin((i / 1999) * 6.2832)]);
    const ring = fallbackRing({ features: [{ geometry: { type: "Polygon", coordinates: [circle] } }] });
    expect(ring.length).toBeLessThanOrEqual(150);
  });
});

describe("bairros", () => {
  it("junta os trechos do contorno e testa pontos", () => {
    const rings = assembleRings([
      [[0, 0], [1, 0]],
      [[1, 1], [1, 0]],
      [[1, 1], [0, 1], [0, 0]],
    ]);
    expect(rings).toHaveLength(1);
    expect(pointInPolygons({ lon: 0.5, lat: 0.5 }, [rings])).toBe(true);
    expect(pointInPolygons({ lon: 2, lat: 0.5 }, [rings])).toBe(false);
  });

  it("lê a resposta com geometria", () => {
    const way = (points: [number, number][]) => ({ type: "way", role: "outer", geometry: points.map(([lon, lat]) => ({ lon, lat })) });
    const [result] = parseNeighborhoods([
      { type: "relation", id: 7, tags: { name: "Pilares" }, members: [way([[0, 0], [1, 0], [1, 1]]), way([[1, 1], [0, 1], [0, 0]])] },
    ]);
    expect(result).toMatchObject({ id: 7, name: "Pilares" });
    expect(result.geometry[0][0].length).toBeGreaterThanOrEqual(4);
  });
});

describe("CSV", () => {
  it("usa BOM, ponto e vírgula, aspas e CRLF", () => {
    expect(toCsv(["A", "B"], [["São João; \"Zé\"", true], [-22.5, null]])).toBe(
      '﻿A;B\r\n"São João; ""Zé""";Sim\r\n-22,5;\r\n',
    );
  });

  it("neutraliza fórmulas", () => {
    expect(toCsv(["A"], [["=HYPERLINK(1)"], ["+55"], ["@x"]])).toContain("'=HYPERLINK(1)\r\n'+55\r\n'@x");
  });

  it("exporta as colunas com datas em dd/mm/aaaa", () => {
    const csv = businessesToCsv([business({ opened_on: "2026-03-05", lat: -22.9 })], () => ({
      city: "Rio de Janeiro",
      uf: "RJ",
      niches: { "oficina-mecanica": { name: "Oficina mecânica", category: "Automotivo" } },
    }));
    const [header, row] = csv.slice(1).split("\r\n");
    expect(header.split(";")).toHaveLength(24);
    expect(row).toContain(";Oficina mecânica;Automotivo;Rua A, 10;Méier;Rio de Janeiro;RJ;");
    expect(row).toContain("(21) 98765-4321;Sim;https://wa.me/5521987654321");
    expect(row).toContain("05/03/2026");
    expect(row).toContain("-22,9");
  });
});

describe("datas e links", () => {
  it("usa o fuso de Brasília", () => {
    expect(formatDate("2026-11-27T01:30:00Z")).toBe("26/11/2026");
    expect(formatDate("2026-11-27")).toBe("27/11/2026");
    expect(localDay(new Date("2026-11-27T01:30:00Z"))).toBe("2026-11-26");
  });

  it("monta os links de busca", () => {
    const links = searchLinks(business({ name: "Bar & Cia" }), "Rio de Janeiro");
    expect(links.maps).toContain("query=Bar%20%26%20Cia%20Rua%20A");
    expect(decodeURIComponent(links.instagram)).toContain('site:instagram.com "Bar & Cia" Rio de Janeiro');
    expect(whatsappUrl("21987654321", "Oi & tchau")).toBe("https://wa.me/5521987654321?text=Oi%20%26%20tchau");
  });
});

describe("filtros e ordem", () => {
  const list = [
    business({ name: "B sem site", score: 50 }),
    business({ name: "A com site", site_class: "site" }),
    business({ name: "Rede", is_chain: true }),
    business({ name: "Corrigida", is_chain: true, not_chain: true, score: 90, phones: [], lat: -22.0 }),
    business({ name: "Bloqueada", blocked: true }),
  ];
  const names = (changes: Partial<typeof DEFAULT_FILTERS> = {}) =>
    filterBusinesses(list, { ...DEFAULT_FILTERS, ...changes }, () => "automotivo").map((b) => b.name);

  it("esconde site, redes e bloqueadas por padrão", () => {
    expect(names()).toEqual(["Corrigida", "B sem site"]);
    expect(names({ tab: "chains" })).toEqual(["Rede"]);
  });

  it("filtra e ordena", () => {
    expect(names({ mobileOnly: true })).toEqual(["B sem site"]);
    expect(names({ text: "sem meier" })).toEqual(["B sem site"]);
    expect(names({ minScore: 60 })).toEqual(["Corrigida"]);
    expect(names({ sort: "name" })).toEqual(["B sem site", "Corrigida"]);
    expect(names({ sort: "distance", origin: { lat: -22.9, lon: -43.28 } })).toEqual(["B sem site", "Corrigida"]);
  });
});
