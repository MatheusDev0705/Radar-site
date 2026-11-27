import type { SiteTemplate } from "@data/niches/types";
import { buildDocument, type Page } from "./html";
import { oficina } from "./templates/oficina";
import type { RenderOptions, SiteAssets, SiteContent } from "./types";

type Template = (content: SiteContent, assets: SiteAssets) => Page;

/**
 * Modelos prontos. Os outros 9 entram depois que o modelo de oficina for
 * aprovado.
 */
export const TEMPLATES: Partial<Record<SiteTemplate, Template>> = { oficina };

export const TEMPLATE_NAMES: Record<SiteTemplate, string> = {
  oficina: "Oficina",
  saude: "Saúde",
  beleza: "Beleza",
  barbearia: "Barbearia",
  restaurante: "Restaurante e delivery",
  pet: "Pet",
  "servicos-casa": "Serviços técnicos de casa",
  "profissional-liberal": "Profissional liberal",
  loja: "Loja",
  "educacao-academia": "Educação ou academia",
};

/** Página completa, num único HTML com CSS e JavaScript embutidos. */
export function renderSite(content: SiteContent, options: RenderOptions): string {
  const template = TEMPLATES[content.template];
  if (!template) throw new Error(`O modelo "${TEMPLATE_NAMES[content.template]}" ainda não está pronto.`);
  return buildDocument(content, options, template(content, options.assets));
}
