import { OPT_OUT } from "@data/niches/helpers";

export const MESSAGE_VARIABLES = [
  "empresa",
  "bairro",
  "cidade",
  "meu_nome",
  "link_previa",
  "assinatura",
] as const;

export type MessageValues = Partial<Record<(typeof MESSAGE_VARIABLES)[number], string>>;

const VARIABLE = /\{(\w+)\}/g;
const isKnown = (name: string): name is keyof MessageValues =>
  (MESSAGE_VARIABLES as readonly string[]).includes(name);

/**
 * Monta a mensagem. Um trecho entre [[ ]] é removido quando alguma variável
 * dentro dele está vazia. Os valores inseridos nunca são reinterpretados.
 */
export function renderMessage(template: string, values: MessageValues): string {
  const value = (name: string) => (isKnown(name) ? (values[name] ?? "").trim() : null);
  const fill = (text: string) =>
    text.replace(VARIABLE, (match, name: string) => value(name) ?? match);

  // split com grupo de captura: índices ímpares são os trechos opcionais.
  return template
    .split(/\[\[([\s\S]*?)\]\]/)
    .map((part, index) => {
      if (index % 2 === 0) return fill(part);
      const missing = [...part.matchAll(VARIABLE)].some((m) => value(m[1]) === "");
      return missing ? "" : fill(part);
    })
    .join("")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Problemas que impedem salvar um modelo de mensagem. */
export function templateProblems(template: string): string[] {
  const problems: string[] = [];
  const text = template.trim();

  if (!text.includes("{meu_nome}")) {
    problems.push("Diga quem você é: inclua {meu_nome}.");
  }
  if (!text.endsWith(OPT_OUT)) {
    problems.push(`Termine com a frase: "${OPT_OUT}"`);
  }
  const unknown = [...text.matchAll(VARIABLE)].map((m) => m[1]).filter((n) => !isKnown(n));
  if (unknown.length > 0) {
    problems.push(`Variável desconhecida: ${unknown.map((n) => `{${n}}`).join(", ")}.`);
  }
  if ((text.match(/\[\[/g)?.length ?? 0) !== (text.match(/\]\]/g)?.length ?? 0)) {
    problems.push("Há um [[ ou ]] sem par.");
  }
  return problems;
}
