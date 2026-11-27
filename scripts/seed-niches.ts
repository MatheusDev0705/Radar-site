/**
 * Grava o catálogo de data/niches no banco. Rode de novo depois de editar.
 * Uso: npm run carga:nichos  [-- --dry-run]
 */
import { CATEGORIES } from "../data/niches";
import { toNicheRows } from "../src/lib/niche-rows";
import { adminClient, isDryRun, run } from "./lib";

run(async () => {
  const rows = toNicheRows(CATEGORIES);
  console.log(`Catálogo: ${rows.length} nichos em ${CATEGORIES.length} categorias.`);
  if (isDryRun) return console.log("Simulação: nada foi gravado.");

  const { error } = await adminClient().from("niches").upsert(rows);
  if (error) throw new Error(`Erro ao gravar nichos: ${error.message}`);
  console.log("Nichos gravados.");
});
