/**
 * Estima o tamanho da carga lendo alguns arquivos direto da internet, sem
 * gravar nada em disco nem no banco.
 * Uso: npm run cnpj:estimar -- --uf RJ --anos 5 [--arquivos 0,1] [--secundarios]
 *
 * O arquivo Estabelecimentos0 (o maior) concentra as inscrições recentes; os
 * demais, as antigas. Por isso ele é lido por inteiro e os outros são
 * estimados a partir de uma amostra.
 */
import { CATEGORIES } from "../../data/niches";
import { ESTABLISHMENT_FIELDS, parseEstablishment } from "../../src/lib/cnpj/parse";
import { matchCnae } from "../../src/lib/cnpj/match";
import { toNicheRows } from "../../src/lib/niche-rows";
import { run } from "../lib";
import { options, passes } from "./options";
import { fileUrl, latestMonth, monthFiles, records, remoteStream } from "./files";

/** Tamanho médio de uma linha com índices, medido no teste do banco. */
const BYTES_PER_ROW = Number(process.env.CNPJ_BYTES_POR_LINHA ?? 500);

run(async () => {
  const config = options();
  const month = config.month ?? (await latestMonth());
  const all = await monthFiles(month);
  const establishments = all.filter((f) => f.name.startsWith("Estabelecimentos"));
  const needed = all.filter((f) => /^(Estabelecimentos|Empresas|Municipios)/.test(f.name));
  const gb = (bytes: number) => (bytes / 1e9).toFixed(2).replace(".", ",");

  const argument = process.argv.indexOf("--arquivos");
  const sample = (argument > 0 ? process.argv[argument + 1] : "0,1").split(",").map(Number);
  const niches = toNicheRows(CATEGORIES);
  const wanted = new Set(niches.flatMap((n) => n.cnae_rules.map((r) => r.code)));

  console.log(`Mês ${month}. UF ${config.states.join(", ")}, abertas nos últimos ${config.years} anos.`);
  console.log(`Download necessário: ${gb(needed.reduce((s, f) => s + f.size, 0))} GB.`);

  const found: { index: number; size: number; selected: number; withPhone: number }[] = [];
  for (const index of sample) {
    const file = establishments.find((f) => f.name === `Estabelecimentos${index}.zip`);
    if (!file) throw new Error(`Arquivo ${index} não existe.`);
    console.log(`Lendo ${file.name} (${(file.size / 1e6).toFixed(0)} MB)…`);
    const count = { index, size: file.size, selected: 0, withPhone: 0 };
    let total = 0;
    for await (const fields of records(remoteStream(fileUrl(month, file.name), file.size), ESTABLISHMENT_FIELDS)) {
      if (++total % 2_000_000 === 0) {
        console.log(`  ${total.toLocaleString("pt-BR")} lidos, ${count.selected.toLocaleString("pt-BR")} no filtro`);
      }
      if (Number(fields[5]) !== 2 || !config.states.includes(fields[19])) continue;
      const item = parseEstablishment(fields);
      if (!passes(item, config)) continue;
      const codes = config.secondary ? [item.mainCnae, ...item.secondaryCnaes] : [item.mainCnae];
      // Sem a razão social, aceita quem tem um código usado por algum nicho.
      if (!codes.some((c) => wanted.has(c))) continue;
      if (matchCnae(codes, item.tradeName, niches).length === 0) continue;
      count.selected++;
      if (item.phones.length > 0) count.withPhone++;
    }
    console.log(`  total: ${total.toLocaleString("pt-BR")} lidos, ${count.selected.toLocaleString("pt-BR")} no filtro`);
    found.push(count);
  }

  const first = found.find((f) => f.index === 0);
  if (!first) throw new Error("Inclua o arquivo 0 na amostra.");
  const others = found.filter((f) => f.index !== 0);
  const otherSize = establishments.filter((f) => f.name !== "Estabelecimentos0.zip").reduce((s, f) => s + f.size, 0);
  const sampledSize = others.reduce((s, f) => s + f.size, 0);
  const factor = sampledSize ? otherSize / sampledSize : 0;
  const scaled = (key: "selected" | "withPhone") =>
    Math.round(first[key] + others.reduce((s, f) => s + f[key], 0) * factor);
  const rows = scaled("selected");
  const withPhone = scaled("withPhone");
  const downloadSize = needed.reduce((s, f) => s + f.size, 0);

  console.log("\nESTIMATIVA (os arquivos fora do 0 são extrapolados da amostra)");
  console.log(`  Empresas no filtro: cerca de ${rows.toLocaleString("pt-BR")} (${rows ? Math.round((withPhone / rows) * 100) : 0}% com telefone)`);
  console.log(`  Banco de dados: cerca de ${Math.round((rows * BYTES_PER_ROW) / 1e6)} MB (o plano grátis do Supabase tem 500 MB)`);
  console.log(`  Disco: ${gb(downloadSize)} GB para os arquivos baixados`);
  console.log("  Nomes que dependem da razão social só são classificados na carga completa.");
});

