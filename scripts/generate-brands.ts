/**
 * Gera data/redes-nsi.json com as marcas do name-suggestion-index (licença
 * BSD-3-Clause) que valem no Brasil e pertencem a algum nicho do catálogo.
 * Uso: npm run gerar:redes            (baixa a versão fixada abaixo)
 *      npm run gerar:redes -- arquivo (usa um nsi.min.json local)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { CATEGORIES } from "../data/niches";
import { run } from "./lib";

const VERSION = "9.0.20261121";
const URL = `https://cdn.jsdelivr.net/npm/name-suggestion-index@${VERSION}/dist/json/nsi.min.json`;

interface Nsi {
  nsi: Record<
    string,
    { items: { displayName: string; locationSet?: { include?: unknown[] }; tags: Record<string, string> }[] }
  >;
}

run(async () => {
  const file = process.argv[2];
  let data: Nsi;
  if (file) {
    data = JSON.parse(readFileSync(file, "utf8")) as Nsi;
  } else {
    const response = await fetch(URL, { signal: AbortSignal.timeout(120_000) });
    if (!response.ok) throw new Error(`Falha ao baixar a lista (${response.status}).`);
    data = (await response.json()) as Nsi;
  }

  // "amenity/restaurant" -> categorias de nicho que usam essa tag.
  const wanted = new Map<string, Set<string>>();
  for (const category of CATEGORIES) {
    for (const selector of category.niches.flatMap((n) => n.osm)) {
      for (const [key, value] of Object.entries(selector.tags)) {
        if (value === "*" || key === "cuisine" || key === "sport") continue;
        const path = `brands/${key}/${value}`;
        wanted.set(path, (wanted.get(path) ?? new Set()).add(category.slug));
      }
    }
  }

  const brands = new Map<string, Set<string>>();
  for (const [path, categories] of wanted) {
    for (const item of data.nsi[path]?.items ?? []) {
      const where = item.locationSet?.include ?? [];
      // Só marcas do Brasil e marcas mundiais.
      if (!where.includes("br") && !where.includes("001")) continue;
      const name = item.tags.brand ?? item.tags.name ?? item.displayName;
      const set = brands.get(name) ?? new Set<string>();
      categories.forEach((c) => set.add(c));
      brands.set(name, set);
    }
  }

  const list = [...brands]
    .sort(([a], [b]) => a.localeCompare(b, "pt-BR"))
    .map(([name, categories]) => ({ name, categories: [...categories].sort() }));
  writeFileSync(
    "data/redes-nsi.json",
    `{"source":"name-suggestion-index ${VERSION} (BSD-3-Clause), https://github.com/osmlab/name-suggestion-index",\n"brands":[\n${list.map((b) => JSON.stringify(b)).join(",\n")}\n]}\n`,
  );
  console.log(`${list.length} marcas gravadas.`);
});
