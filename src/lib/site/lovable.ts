import { formatPhone } from "@/lib/phone";
import { pendingFields } from "./defaults";
import { greeting } from "./html";
import { TEMPLATE_NAMES } from "./render";
import { FONTS, colorsFor } from "./styles";
import type { SiteContent } from "./types";

const list = (items: string[]) => items.map((i) => `- ${i}`).join("\n");

const or = (value: string) => value || "[PREENCHER — não invente]";

/** Prompt para recriar o site no Lovable com as mesmas escolhas. */
export function lovablePrompt(c: SiteContent): string {
  const colors = colorsFor(c.palette, c.customColor);
  const font = FONTS[c.fonts];
  const s = c.sections;
  const sections = [
    "Topo com nome e bairro",
    `Destaque com o título e o formulário "${c.form.title}"`,
    s.services && "Lista de serviços",
    s.steps && "Como funciona (passos numerados)",
    s.about && "Sobre a empresa",
    s.gallery && c.photos.length > 0 && "Galeria de fotos (vou enviar as imagens)",
    s.visit && "Endereço, horário e link do Google Maps",
    s.visit && s.map && c.lat !== null && "Mapa incorporado do OpenStreetMap",
    "Botão flutuante de WhatsApp no celular",
    "Rodapé",
  ].filter((x): x is string => Boolean(x));

  const pending = pendingFields(c);

  return `Crie um site de uma página, pensado primeiro para o celular, rápido e acessível, em português do Brasil.

## Regra principal
Use somente as informações abaixo. Não invente avaliações, depoimentos, notas, anos de experiência, preços, garantias, prêmios, serviços nem horários. O que estiver marcado como [PREENCHER — não invente] deve aparecer destacado na página para eu completar.

## Empresa
- Nome: ${or(c.name)}
- Tipo: ${c.nicheName} (modelo "${TEMPLATE_NAMES[c.template]}")
- Bairro: ${or(c.neighborhood)}
- Cidade: ${c.city} - ${c.uf}
- Endereço: ${or(c.address)}${c.postcode ? `\n- CEP: ${c.postcode}` : ""}${c.lat !== null && c.lon !== null ? `\n- Coordenadas: ${c.lat}, ${c.lon}` : ""}
- WhatsApp: ${c.whatsapp ? `${formatPhone(c.whatsapp)} (link https://wa.me/55${c.whatsapp})` : or("")}${c.phone ? `\n- Telefone: ${formatPhone(c.phone)}` : ""}${c.email ? `\n- E-mail: ${c.email}` : ""}${c.instagram ? `\n- Instagram: ${c.instagram}` : ""}${c.facebook ? `\n- Facebook: ${c.facebook}` : ""}

## Visual
- Cor principal: ${colors.primary} (texto sobre ela: ${colors.onPrimary})
- Cor de destaque, nos botões: ${colors.accent} (texto sobre ela: ${colors.onAccent})
- Fundo suave: ${colors.soft}
- Texto: ${colors.ink}
- Fontes do Google Fonts: ${font.display} nos títulos e ${font.body} no texto${c.logo ? "\n- Vou enviar o logotipo" : ""}

## Seções, nesta ordem
${list(sections)}

## Textos
- Título principal: ${or(c.headline)}
- Frase de apoio: ${c.subheadline || "(sem frase)"}${s.about ? `\n- Sobre: ${or(c.about)}` : ""}
${s.services ? `\n## Serviços\n${list(c.services.filter((x) => x.name).map((x) => (x.description ? `${x.name}: ${x.description}` : x.name)))}\n` : ""}${s.steps ? `\n## Como funciona\n${list(c.steps.filter((x) => x.title).map((x) => `${x.title}: ${x.text}`))}\n` : ""}${s.visit ? `\n## Horário\n${list(c.hours.filter((h) => h.days).map((h) => `${h.days}: ${or(h.time)}`))}\n` : ""}
## Formulário e botão de WhatsApp
- Título: "${c.form.title}". Texto de ajuda: "${c.form.help}"
- Opções de múltipla escolha: ${c.form.options.filter(Boolean).join("; ") || "(nenhuma)"}
- Campo de texto: "${c.form.fieldLabel}" (exemplo: "${c.form.fieldPlaceholder}")
- Botão "${c.form.button}": abre https://wa.me/55${c.whatsapp || "[PREENCHER]"}?text= com a mensagem codificada.
- A mensagem começa com "${greeting(c)}", depois acrescenta "${c.form.fieldLabel}: (texto digitado)." se houver texto e "${c.form.listLabel}: (opções marcadas)." se houver opções.
- O site não envia nada sozinho: apenas abre a conversa.

## Busca e compartilhamento
- title e description com o tipo de negócio, o bairro e a cidade
- tags Open Graph e dados estruturados LocalBusiness (JSON-LD), só com as informações acima
${pending.length ? `\n## Falta preencher\n${list(pending)}\n` : ""}`;
}
