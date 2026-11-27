/**
 * Confere os códigos CNAE do catálogo na API oficial do IBGE/CONCLA e gera:
 *  - data/cnae-subclasses.json  (descrições usadas pelo app e pelos testes)
 *  - docs/mapeamento-cnae.md    (para revisão)
 * Uso: npm run relatorio:cnae
 */
import { writeFileSync } from "node:fs";
import { CATEGORIES } from "../data/niches";
import { run } from "./lib";

const URL = "https://servicodados.ibge.gov.br/api/v2/cnae/subclasses";

const format = (code: string) => `${code.slice(0, 4)}-${code[4]}/${code.slice(5)}`;

run(async () => {
  const response = await fetch(URL, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`O IBGE respondeu ${response.status}.`);
  const official = (await response.json()) as { id: string; descricao: string }[];
  const byCode = new Map(official.map((s) => [s.id, s.descricao.trim()]));

  const niches = CATEGORIES.flatMap((c) => c.niches);
  const used = [...new Set(niches.flatMap((n) => n.cnae.map((r) => r.code)))].sort();
  const unknown = used.filter((code) => !byCode.has(code));
  if (unknown.length > 0) {
    throw new Error(`Códigos que não existem na tabela oficial: ${unknown.join(", ")}`);
  }

  writeFileSync(
    "data/cnae-subclasses.json",
    JSON.stringify(Object.fromEntries(used.map((c) => [c, byCode.get(c)])), null, 2) + "\n",
  );

  const lines = [
    "# Mapeamento de nichos para CNAE (para revisão)",
    "",
    `Fonte: ${URL}`,
    `Gerado por \`npm run relatorio:cnae\` em ${new Date().toLocaleDateString("pt-BR")}.`,
    "",
    "Edite os códigos em `data/niches/` e rode o comando de novo.",
    "",
    "**Regra de desempate:** quando dois nichos usam o mesmo código, vence o que exige",
    "palavra no nome; o nicho sem exigência fica com o restante.",
  ];
  for (const category of CATEGORIES) {
    lines.push("", `## ${category.name}`, "", "| Nicho | CNAE | Descrição oficial | Exige no nome |", "|---|---|---|---|");
    for (const n of category.niches) {
      n.cnae.forEach((rule, index) => {
        lines.push(
          `| ${index === 0 ? n.name : ""} | ${format(rule.code)} | ${byCode.get(rule.code)} | ${rule.nameKeywords?.join(", ") ?? "—"} |`,
        );
      });
    }
    const notes = category.niches.filter((n) => n.cnaeNote);
    if (notes.length > 0) {
      lines.push("", ...notes.map((n) => `- **${n.name}:** ${n.cnaeNote}`));
    }
  }
  writeFileSync("docs/mapeamento-cnae.md", lines.join("\n") + "\n");
  console.log(`${used.length} subclasses conferidas em ${niches.length} nichos.`);
});
