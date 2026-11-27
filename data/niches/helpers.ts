import type { CnaeRule, Niche, OsmSelector, SiteTemplate } from "./types";

/** Frase que encerra toda mensagem. O editor não deixa salvar sem ela. */
export const OPT_OUT = "Se não tiver interesse, é só avisar que não mando mais.";

/**
 * As 3 variações padrão. Trechos entre [[ ]] somem quando falta algum dado
 * (bairro, prévia ou assinatura).
 */
export function defaultMessages(offer: string): [string, string, string] {
  const end = `\n\n[[{assinatura}\n\n]]${OPT_OUT}`;
  return [
    `Oi! Aqui é {meu_nome}, faço sites para comércios locais. Procurei {empresa}[[ no bairro {bairro}]] e não encontrei um site. Posso montar uma página com ${offer}.[[\n\nFiz uma prévia para você ver: {link_previa}]]\n\nQuer que eu explique como funciona?${end}`,
    `Olá, tudo bem? Meu nome é {meu_nome} e crio sites para negócios locais. Para {empresa}[[, no bairro {bairro}]], pensei em uma página com ${offer}.[[\n\nMontei um exemplo com o nome de vocês: {link_previa}]]\n\nPosso te mostrar como ficaria?${end}`,
    `Oi, sou {meu_nome}. Trabalho com sites simples, feitos para abrir bem no celular. A ideia para {empresa}[[ (bairro {bairro})]] é uma página com ${offer}.[[\n\nDá para ver uma prévia aqui: {link_previa}]]\n\nFaz sentido conversarmos?${end}`,
  ];
}

export const tag = (kv: string, nameKeywords?: string[]): OsmSelector => {
  const tags = Object.fromEntries(
    kv.split(" ").map((pair) => pair.split("=") as [string, string]),
  );
  return nameKeywords ? { tags, nameKeywords } : { tags };
};

export const cnae = (codes: string, nameKeywords?: string[]): CnaeRule[] =>
  codes.split(" ").map((code) => (nameKeywords ? { code, nameKeywords } : { code }));

interface NicheInput {
  slug: string;
  name: string;
  icon: string;
  template: SiteTemplate;
  osm: OsmSelector[];
  keepKeywords?: string[];
  cnae: CnaeRule[];
  cnaeNote?: string;
  offer: string;
  services: string[];
}

export const niche = ({ offer, template, ...rest }: NicheInput): Niche => ({
  ...rest,
  siteTemplate: template,
  messages: defaultMessages(offer),
});
