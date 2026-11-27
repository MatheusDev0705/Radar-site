/**
 * Teste real da fase 2: oficinas na Zona Norte do Rio, direto na Overpass,
 * usando o mesmo código do sistema. Compara com uma lista vista no Google Maps.
 * Uso: node --import tsx scripts/teste-zona-norte.ts
 */
import { randomUUID } from "node:crypto";
import { CATEGORIES } from "../data/niches";
import { comparableName } from "../src/lib/dedupe";
import { planIngest } from "../src/lib/ingest";
import { toNicheRows } from "../src/lib/niche-rows";
import { toCandidate } from "../src/lib/osm-candidate";
import {
  accentRegex,
  buildNeighborhoodQuery,
  parseNeighborhoods,
  runOverpass,
} from "../src/lib/overpass";
import { fetchSearchElements } from "../src/lib/run-search";
import { DEFAULT_OVERPASS_URL } from "../src/lib/settings";
import { run } from "./lib";

const IBGE = 3304557;
const WANTED = ["Engenho da Rainha", "Inhaúma", "Pilares", "Méier", "Engenho Novo"];
/** sul, oeste, norte, leste */
const ZONE = "-22.935,-43.345,-22.84,-43.25";
/** Nome da lista e o trecho que identifica a empresa. */
const REFERENCE: [string, string][] = [
  ["Mecânico Bruno Garagem 39", "garagem 39"],
  ["Auto Mecânica Cicleyton", "cicleyton"],
  ["MFGARAGE", "mf ?garage"],
  ["JRA Rio Mecânica", "jra"],
  ["FARO Complexo Automotivo", "faro"],
  ["Oficina Manuelzinho", "man[ou]elzinho"],
  ["Xodó Auto Center", "xodo"],
  ["Auto Center Stop Car", "stop ?car"],
];

/** Fora do navegador é preciso se identificar. */
const identified: typeof fetch = (input, init) =>
  fetch(input, { ...init, headers: { "user-agent": "radar-dev/0.1" } });

const common = { endpoint: DEFAULT_OVERPASS_URL, timeoutSeconds: 90, fetchFn: identified, delays: [30, 45, 60, 90] };
const log = (text: string) => console.log(`  ${text}`);
const pause = () => new Promise((resolve) => setTimeout(resolve, 20_000));

run(async () => {
  console.log("1. Bairros");
  const raw = await runOverpass({
    ...common,
    query: buildNeighborhoodQuery(IBGE, 90),
    onRetry: (n, s) => log(`tentativa ${n} em ${s}s`),
  });
  const neighborhoods = parseNeighborhoods(raw.elements);
  const chosen = WANTED.map((name) => neighborhoods.find((n) => n.name === name));
  console.log(`  ${neighborhoods.length} bairros; escolhidos: ${chosen.filter(Boolean).length}/5`);
  const items = chosen.filter((n) => n !== undefined).map(({ id, name }) => ({ id, name }));

  const niches = toNicheRows(CATEGORIES);
  const automotive = niches.filter((n) => n.category_slug === "automotivo");

  await pause();
  console.log("2. Busca nos 5 bairros (categoria Automotivo)");
  const elements = await fetchSearchElements(
    { ...common, ibgeCode: IBGE, region: { type: "neighborhoods", items }, selectors: automotive.flatMap((n) => n.osm_selectors) },
    { onStatus: log, loadBoundary: async () => { throw new Error("não usado"); }, fetchFn: identified, delays: common.delays },
  );
  const rows = planIngest(
    elements.map((e) => toCandidate(e, niches)).filter((c) => c !== null),
    [],
    {
      ibgeCode: IBGE,
      wantedNiches: automotive.map((n) => n.slug),
      neighborhoods,
      chainReason: () => null,
      hash: () => "-",
      newId: randomUUID,
    },
  );
  const mechanics = rows.filter((r) => r.niche_slugs.includes("oficina-mecanica"));
  console.log(`  elementos: ${elements.length} | empresas: ${rows.length} | oficinas mecânicas: ${mechanics.length}`);
  for (const r of rows) {
    console.log(
      `   - ${r.name} [${r.niche_slugs.join(",")}] ${r.neighborhood ?? "?"} | ${r.site_class} | tel: ${r.phones.length}`,
    );
  }

  await pause();
  console.log("3. Os 8 nomes na região (retângulo da Zona Norte), com qualquer tag");
  const pattern = REFERENCE.map(([, p]) =>
    p.startsWith("jra") || p === "faro" ? `(^| )${p}($| )` : p.replace(/[a-z]{3,}/g, accentRegex),
  ).join("|");
  const byName = await runOverpass({
    ...common,
    query: `[out:json][timeout:90];nwr["name"~"${pattern}",i](${ZONE});out center tags;`,
    onRetry: (n, s) => log(`tentativa ${n} em ${s}s`),
  });

  console.log("4. Comparação");
  let found = 0;
  for (const [name, p] of REFERENCE) {
    const test = new RegExp(`(^| )(${p})($| )`);
    const inSearch = rows.find((r) => test.test(comparableName(r.name)));
    if (inSearch) found++;
    const anywhere = byName.elements
      .filter((e) => test.test(comparableName(e.tags?.name ?? "")))
      .map((e) => `${e.tags?.name} [${["shop", "amenity", "craft", "office", "highway", "leisure"].filter((k) => e.tags?.[k]).map((k) => `${k}=${e.tags![k]}`).join(" ")}]`);
    console.log(`  ${inSearch ? "ACHOU " : "faltou"} ${name}${inSearch ? ` -> ${inSearch.name}` : ""}`);
    if (anywhere.length > 0) log(`no OSM (região): ${anywhere.slice(0, 6).join("; ")}`);
  }
  console.log(`RESULTADO: ${found} de ${REFERENCE.length}`);
});
