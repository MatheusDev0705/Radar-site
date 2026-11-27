/**
 * Carrega todos os municípios do IBGE no banco.
 * Uso: npm run carga:ibge            (grava)
 *      npm run carga:ibge -- --dry-run  (só baixa e confere)
 */
import { IBGE_MUNICIPALITIES_URL, parseMunicipalities } from "../src/lib/ibge";
import { adminClient, chunks, isDryRun, run } from "./lib";

run(async () => {
  const response = await fetch(IBGE_MUNICIPALITIES_URL, {
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) throw new Error(`O IBGE respondeu ${response.status}. Tente de novo.`);

  const rows = parseMunicipalities(await response.json());
  const states = new Set(rows.map((r) => r.uf));
  console.log(`IBGE: ${rows.length} municípios em ${states.size} UFs.`);
  if (rows.length < 5500 || states.size !== 27) {
    throw new Error("A lista veio incompleta. Nada foi gravado.");
  }
  if (isDryRun) return console.log("Simulação: nada foi gravado.");

  const supabase = adminClient();
  for (const batch of chunks(rows, 500)) {
    const { error } = await supabase.from("municipalities").upsert(batch);
    if (error) throw new Error(`Erro ao gravar municípios: ${error.message}`);
  }
  console.log("Municípios gravados.");
});
