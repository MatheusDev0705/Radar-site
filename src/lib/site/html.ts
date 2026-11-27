import { formatPhone } from "@/lib/phone";
import { toUrl } from "@/lib/site-class";
import type { RenderOptions, SiteContent } from "./types";

export const esc = (value: string) =>
  value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** JSON seguro dentro de <script>: não permite fechar a tag. */
export const jsonScript = (value: unknown) =>
  JSON.stringify(value).replace(/</g, "\\u003c");

/** Campo que ainda precisa ser preenchido. */
export const missing = (label: string) => `<mark class="preencher">Preencher: ${esc(label)}</mark>`;

export const textOr = (value: string, label: string) => (value ? esc(value) : missing(label));

/** Endereço externo seguro (só http e https), ou null. */
export function safeUrl(value: string): string | null {
  return value ? (toUrl(value)?.href ?? null) : null;
}

export const place = (c: SiteContent) =>
  [c.neighborhood, c.city].filter(Boolean).join(", ");

export const fullAddress = (c: SiteContent) =>
  [c.address, place(c), c.uf].filter(Boolean).join(" - ");

export const mapsLink = (c: SiteContent) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.name} ${fullAddress(c)}`)}`;

export function mapEmbed(c: SiteContent): string {
  if (c.lat === null || c.lon === null) return "";
  const d = 0.004;
  const bbox = [c.lon - d, c.lat - d, c.lon + d, c.lat + d].map((n) => n.toFixed(5)).join("%2C");
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${c.lat.toFixed(5)}%2C${c.lon.toFixed(5)}`;
  return `<iframe class="mapa" title="Mapa de ${esc(c.name)}" loading="lazy" src="${src}"></iframe>`;
}

export const whatsappHref = (c: SiteContent, text: string) =>
  c.whatsapp ? `https://wa.me/55${c.whatsapp}?text=${encodeURIComponent(text)}` : null;

export const greeting = (c: SiteContent) => `Olá, ${c.name}! Vi o site e queria um orçamento.`;

export const WHATSAPP_ICON =
  '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.5-.3Z"/></svg>';

export const phoneText = (national: string) => (national ? formatPhone(national) : "");

/**
 * Script do formulário. É fixo (os dados ficam num JSON à parte), para a
 * prévia poder liberar só ele na política de segurança.
 */
export const FORM_SCRIPT = `(function(){
var data=JSON.parse(document.getElementById("dados").textContent);
var form=document.getElementById("orcamento");
if(!form)return;
form.addEventListener("submit",function(e){
e.preventDefault();
if(!data.whatsapp){alert("Falta preencher o WhatsApp da empresa.");return;}
var marked=Array.prototype.map.call(form.querySelectorAll("input[type=checkbox]:checked"),function(i){return i.value});
var field=form.querySelector("input[type=text]");
var text=data.greeting;
if(field&&field.value.trim())text+=" "+data.fieldLabel+": "+field.value.trim()+".";
if(marked.length)text+=" "+data.listLabel+": "+marked.join(", ")+".";
window.open("https://wa.me/55"+data.whatsapp+"?text="+encodeURIComponent(text),"_blank","noopener");
});
})();`;

/** Conta visita e clique pelo navegador, só na prévia. */
export const TRACK_SCRIPT = `(function(){
var data=JSON.parse(document.getElementById("previa").textContent);
function send(kind){
var body=JSON.stringify({kind:kind});
if(navigator.sendBeacon)navigator.sendBeacon(data.url,body);
else fetch(data.url,{method:"POST",body:body,keepalive:true});
}
function visit(){if(document.visibilityState!=="visible")return;document.removeEventListener("visibilitychange",visit);send("visit")}
document.addEventListener("visibilitychange",visit);
visit();
var want=document.getElementById("quero");
if(want)want.addEventListener("click",function(){send("cta")});
})();`;

export interface Page {
  fontsUrl: string;
  css: string;
  body: string;
  /** Tipo do schema.org, como "AutoRepair". */
  schemaType: string;
}

const PREVIEW_CSS = `
.previa-faixa{background:#111;color:#eee;font:500 13px/1.4 system-ui,sans-serif;text-align:center;padding:7px 12px}
.previa-quero{position:fixed;left:12px;bottom:12px;z-index:50;background:#12833f;color:#fff;font:700 16px/1 system-ui,sans-serif;padding:16px 20px;border-radius:999px;text-decoration:none;box-shadow:0 8px 24px rgba(0,0,0,.35)}
`;

/** Monta o documento completo com SEO, Open Graph e dados estruturados. */
export function buildDocument(content: SiteContent, options: RenderOptions, page: Page): string {
  const where = place(content);
  const title = `${content.name} | ${content.nicheName}${where ? ` em ${where}` : ""}`;
  const description = `${content.nicheName}${where ? ` em ${where}` : ""}. ${
    content.services.slice(0, 5).map((s) => s.name).filter(Boolean).join(", ")
  }. Fale pelo WhatsApp.`.replace(/\. \. /, ". ");

  // Open Graph e dados estruturados só levam o que é conhecido.
  const image = [options.assets.photos[0], options.assets.logo].find((src) => src?.startsWith("http"));
  const schema = {
    "@context": "https://schema.org",
    "@type": page.schemaType,
    name: content.name,
    description,
    ...(options.url && { url: options.url }),
    ...(image && { image }),
    ...((content.whatsapp || content.phone) && { telephone: `+55${content.whatsapp || content.phone}` }),
    ...(content.email && { email: content.email }),
    address: {
      "@type": "PostalAddress",
      ...(content.address && { streetAddress: content.address }),
      addressLocality: content.city,
      addressRegion: content.uf,
      ...(content.postcode && { postalCode: content.postcode }),
      addressCountry: "BR",
    },
    ...(content.lat !== null && content.lon !== null && {
      geo: { "@type": "GeoCoordinates", latitude: content.lat, longitude: content.lon },
    }),
    sameAs: [safeUrl(content.instagram), safeUrl(content.facebook)].filter(Boolean),
  };

  const { preview } = options;
  const want = preview
    ? `https://wa.me/55${preview.ownerWhatsapp}?text=${encodeURIComponent(
        `Oi, ${preview.ownerName}! Vi a prévia do site da ${content.name} e quero esse site.`,
      )}`
    : "";

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${preview ? '<meta name="robots" content="noindex, nofollow">\n' : ""}<meta property="og:type" content="website">
<meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
${options.url ? `<meta property="og:url" content="${esc(options.url)}">\n` : ""}${image ? `<meta property="og:image" content="${esc(image)}">\n` : ""}<script type="application/ld+json">${jsonScript(schema)}</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${esc(page.fontsUrl)}" rel="stylesheet">
<style>
.preencher{background:#ffe45c;color:#15202b;border:1px dashed #15202b;border-radius:4px;padding:0 6px;font-size:.9em}
${page.css}${preview ? PREVIEW_CSS : ""}</style>
</head>
<body>
${preview ? `<div class="previa-faixa">Prévia feita por ${esc(preview.ownerName)}</div>\n` : ""}${page.body}
<script type="application/json" id="dados">${jsonScript({
    whatsapp: content.whatsapp,
    greeting: greeting(content),
    fieldLabel: content.form.fieldLabel,
    listLabel: content.form.listLabel,
  })}</script>
<script>${FORM_SCRIPT}</script>
${preview ? `<a class="previa-quero" id="quero" href="${esc(want)}" target="_blank" rel="noopener">Quero esse site</a>\n` : ""}${
    preview?.trackUrl
      ? `<script type="application/json" id="previa">${jsonScript({ url: preview.trackUrl })}</script>\n<script>${TRACK_SCRIPT}</script>\n`
      : ""
  }</body>
</html>
`;
}
