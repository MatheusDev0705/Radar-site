/**
 * Carga dos dados abertos do CNPJ.
 * Uso: npm run cnpj:carga -- --uf RJ --anos 5 [--secundarios] [--mes 2026-11]
 *      Sem --confirmar, baixa e processa, mostra o resultado e NÃO grava.
 *      --so-gravar  grava o resultado já processado (linhas.jsonl), sem refazer.
 *      --maximo-mb  não grava se o banco estimado passar disso (padrão 300).
 */
import { createReadStream, createWriteStream, mkdirSync, statfsSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import aliases from "../../data/municipios-receita.json";
import { COMPANY_FIELDS, ESTABLISHMENT_FIELDS } from "../../src/lib/cnpj/parse";
import { IBGE_MUNICIPALITIES_URL, parseMunicipalities } from "../../src/lib/ibge";
import { adminClient, chunks, run } from "../lib";
import { download, fileRecords, latestMonth, monthFiles, type RemoteFile } from "./files";
import { options } from "./options";
import { buildRows, type CnpjRow } from "./pipeline";

const BYTES_PER_ROW = Number(process.env.CNPJ_BYTES_POR_LINHA ?? 500);
const gb = (bytes: number) => `${(bytes / 1e9).toFixed(2).replace(".", ",")} GB`;

const argument = (name: string) => {
  const index = process.argv.indexOf(name);
  return index > 0 ? process.argv[index + 1] : undefined;
};
const MAX_MB = Number(argument("--maximo-mb") ?? 300);
const estimateMb = (rows: number) => Math.round((rows * BYTES_PER_ROW) / 1e6);

/** Resultado processado, para poder gravar de novo sem refazer as passadas. */
async function saveRows(path: string, rows: CnpjRow[]) {
  const lines = (function* () {
    for (const row of rows) yield `${JSON.stringify(row)}\n`;
  })();
  await pipeline(Readable.from(lines), createWriteStream(path));
}

async function loadRows(path: string) {
  const rows: CnpjRow[] = [];
  for await (const line of createInterface({ input: createReadStream(path), crlfDelay: Infinity })) {
    if (line) rows.push(JSON.parse(line) as CnpjRow);
  }
  return rows;
}

async function write(rows: CnpjRow[], states: string[], month: string) {
  if (rows.length === 0) throw new Error("Nenhuma empresa no filtro. Nada foi gravado.");
  if (estimateMb(rows.length) > MAX_MB) {
    throw new Error(
      `O banco ficaria com cerca de ${estimateMb(rows.length)} MB, acima do limite de ${MAX_MB} MB. Nada foi gravado.`,
    );
  }
  const supabase = adminClient();
  const unique = [...new Map(rows.map((r) => [r.cnpj, r])).values()];
  let sent = 0;
  for (const batch of chunks(unique, 1000)) {
    for (let attempt = 1; ; attempt++) {
      const { error } = await supabase.from("cnpj_establishments").upsert(batch);
      if (!error) break;
      if (attempt >= 5) {
        throw new Error(`Erro ao gravar: ${error.message}. Rode de novo com --so-gravar --confirmar.`);
      }
      await new Promise((resolve) => setTimeout(resolve, attempt * 3000));
    }
    sent += batch.length;
    if (sent % 20_000 < 1000) console.log(`  gravadas ${sent.toLocaleString("pt-BR")}`);
  }
  // Remove o que sumiu da base (baixadas, fora do prazo ou de outro filtro).
  const { error } = await supabase
    .from("cnpj_establishments")
    .delete()
    .in("uf", states)
    .neq("reference", month);
  if (error) throw new Error(`Erro ao limpar dados antigos: ${error.message}`);
  console.log(`Carga concluída: ${sent.toLocaleString("pt-BR")} empresas gravadas.`);
}

run(async () => {
  const config = options();
  const month = config.month ?? (await latestMonth());
  const files = (await monthFiles(month)).filter((f) =>
    /^(Estabelecimentos\d|Empresas\d|Municipios)\.zip$/.test(f.name),
  );
  if (files.length < 21) throw new Error(`A pasta ${month} está incompleta (${files.length} arquivos).`);

  const folder = join(config.folder, month);
  mkdirSync(folder, { recursive: true });
  const saved = join(folder, "linhas.jsonl");
  if (process.argv.includes("--so-gravar")) {
    const rows = await loadRows(saved);
    console.log(`Empresas lidas de ${saved}: ${rows.length.toLocaleString("pt-BR")}`);
    if (process.argv.includes("--confirmar")) await write(rows, config.states, month);
    return;
  }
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
  console.log(`Espaço estimado no banco: ${estimateMb(rows.length)} MB (plano grátis: 500 MB no total).`);
  console.log(`Arquivos baixados em ${folder} (${gb(size)}). Pode apagar depois.`);
  await saveRows(saved, rows);

  if (!process.argv.includes("--confirmar")) {
    console.log("\nNada foi gravado. Confira o tamanho e rode com --so-gravar --confirmar.");
    return;
  }
  await write(rows, config.states, month);
});
