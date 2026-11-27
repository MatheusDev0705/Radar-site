import { describe, expect, it } from "vitest";
import { OPT_OUT } from "@data/niches/helpers";
import { CATEGORIES } from "@data/niches";
import { renderMessage, templateProblems } from "@/lib/whatsapp";

const niches = CATEGORIES.flatMap((c) => c.niches);
const full = {
  empresa: "Oficina do Zé",
  bairro: "Méier",
  cidade: "Rio de Janeiro",
  meu_nome: "Carlos",
  link_previa: "https://exemplo.test/p/abc",
  assinatura: "Carlos Sites",
};

describe("renderMessage", () => {
  it("preenche as variáveis", () => {
    expect(renderMessage("Oi, {empresa}! Sou {meu_nome}.", full)).toBe("Oi, Oficina do Zé! Sou Carlos.");
  });

  it("remove o trecho opcional quando falta o dado", () => {
    const template = "Vi {empresa}[[ no bairro {bairro}]].[[ Prévia: {link_previa}]]";
    expect(renderMessage(template, { empresa: "X" })).toBe("Vi X.");
    expect(renderMessage(template, full)).toBe(
      "Vi Oficina do Zé no bairro Méier. Prévia: https://exemplo.test/p/abc",
    );
  });

  it("não reinterpreta o conteúdo dos valores", () => {
    expect(renderMessage("{empresa}", { empresa: "[[{meu_nome}]]", meu_nome: "X" })).toBe("[[{meu_nome}]]");
  });

  it.each(niches.map((n) => [n.slug, n] as const))("mensagens de %s", (_slug, niche) => {
    expect(new Set(niche.messages).size).toBe(3);
    for (const template of niche.messages) {
      expect(templateProblems(template)).toEqual([]);
      for (const values of [full, { empresa: "Loja", meu_nome: "Carlos" }]) {
        const text = renderMessage(template, values);
        expect(text).not.toMatch(/[{}[\]]/);
        expect(text).not.toMatch(/ {2}| [.,]|\n{3}/);
        expect(text).toContain("Carlos");
        expect(text.endsWith(OPT_OUT)).toBe(true);
      }
    }
  });
});

describe("templateProblems", () => {
  it("exige o nome, a frase de parada e variáveis conhecidas", () => {
    expect(templateProblems("Oi {nome} [[")).toHaveLength(4);
  });
});
