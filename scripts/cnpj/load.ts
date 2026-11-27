/**
 * Carga dos dados abertos do CNPJ.
 * Uso: npm run cnpj:carga -- --uf RJ --anos 5 [--secundarios] [--mes 2026-11]
 *      Sem --confirmar, baixa e processa, mostra o resultado e NÃO grava.
 */
import { mkdirSync, statfsSync } from "node:fs";
import { join } from "node:path";
import aliases from "../../data/municipios-receita.json";
import { COMPANY_FIELDS, ESTABLISHMENT_FIELDS } from "../../src/lib/cnpj/parse";
import { IBGE_MUNICIPALITIES_URL, parseMunicipalities } from "../../src/lib/ibge";
import { adminClient, chunks, run } from "../lib";
import { download, fileRecords, latestMonth, monthFiles, type RemoteFile } from "./files";
import { options } from "./options";
import { buildRows } from "./pipeline";

const BYTES_PER_ROW = Number(process.env.CNPJ_BYTES_POR_LINHA ?? 500);
const gb = (bytes: number) => `${(bytes / 1e9).toFixed(2).replace(".", ",")} GB`;

run(async () => {
  const config = options();
  const month = config.month ?? (await latestMonth());
  const files = (await monthFiles(month)).filter((f) =>
    /^(Estabelecimentos\d|Empresas\d|Municipios)\.zip$/.test(f.name),
  );
  if (files.length < 21) throw new Error(`A pasta ${month} está incompleta (${files.length} arquivos).`);

  const folder = join(config.folder, month);
  mkdirSync(folder, { recursive: true });
  const size = files.reduce((sum, f) => sum + f.size, 0);
  const disk = statfsSync(folder);
  console.log(`Mês ${month}: ${files.length} arquivos, ${gb(size)}. Livre no disco: ${gb(disk.bavail * disk.bsize)}.`);
  if (disk.bavail * disk.bsize < size * 1.1) throw new Error("Falta espaço em disco.");

  for (const file of files) {
    console.log(`Baixando ${file.name}…`);
    await download(month, file, join(folder, file.name));
  }

  const read = (prefix: string, fields: number) => async function* () {
    const matching = files.filter((f: RemoteFile) => f.name.startsWith(prefix));
    for (const file of matching) {
      console.log(`  lendo ${file.name}`);
      yield* fileRecords(join(folder, file.name), fields);
    }
  };

  const response = await fetch(IBGE_MUNICIPALITIES_URL, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`O IBGE respondeu ${response.status}.`);
  const ibge = parseMunicipalities(await response.json());

  const { rows, unmatched } = await buildRows(
    {
      establishments: read("Estabelecimentos", ESTABLISHMENT_FIELDS),
      companies: read("Empresas", COMPANY_FIELDS),
      cities: read("Municipios", 2),
    },
    config,
    ibge,
    aliases.aliases,
    month,
    console.log,
  );

  if (unmatched.length > 0) {
    console.log("\nMunicípios sem correspondência no IBGE (ficaram de fora):");
    for (const city of unmatched) console.log(`  ${city.rfCode} ${city.name} (${city.uf})`);
    console.log("Inclua o nome em data/municipios-receita.json.");
  }
  console.log(`\nEmpresas prontas: ${rows.length.toLocaleString("pt-BR")}`);
  console.log(`Espaço estimado no banco: ${Math.round((rows.length * BYTES_PER_ROW) / 1e6)} MB (plano grátis: 500 MB no total).`);
  console.log(`Arquivos baixados em ${folder} (${gb(size)}). Pode apagar depois.`);

  if (!process.argv.includes("--confirmar")) {
    console.log("\nNada foi gravado. Confira o tamanho e rode de novo com --confirmar.");
    return;
  }

  const supabase = adminClient();
  let sent = 0;
  for (const batch of chunks(rows, 1000)) {
    const { error } = await supabase.from("cnpj_establishments").upsert(batch);
    if (error) throw new Error(`Erro ao gravar: ${error.message}`);
    sent += batch.length;
    if (sent % 20_000 < 1000) console.log(`  gravadas ${sent.toLocaleString("pt-BR")}`);
  }
  // Remove o que sumiu da base (baixadas, fora do prazo ou de outro filtro).
  const { error } = await supabase
    .from("cnpj_establishments")
    .delete()
    .in("uf", config.states)
    .neq("reference", month);
  if (error) throw new Error(`Erro ao limpar dados antigos: ${error.message}`);
  console.log("Carga concluída.");
});
