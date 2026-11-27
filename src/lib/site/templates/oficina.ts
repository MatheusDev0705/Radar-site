import {
  WHATSAPP_ICON,
  esc,
  greeting,
  mapEmbed,
  mapsLink,
  missing,
  phoneText,
  place,
  safeUrl,
  textOr,
  whatsappHref,
  type Page,
} from "../html";
import { FONTS, colorsFor, fontsUrl } from "../styles";
import type { SiteAssets, SiteContent } from "../types";

/**
 * Modelo de oficina. Parte do site modelo do dono do sistema: topo com a cor
 * do macacão, faixa de sinalização e a "ordem de serviço" que monta a
 * mensagem do WhatsApp.
 */
export function oficina(c: SiteContent, assets: SiteAssets): Page {
  const colors = colorsFor(c.palette, c.customColor);
  const font = FONTS[c.fonts];
  const where = place(c);
  const whats = whatsappHref(c, greeting(c));
  const on = (section: keyof SiteContent["sections"]) => c.sections[section];
  const services = c.services.filter((s) => s.name);
  const steps = c.steps.filter((s) => s.title);
  const social = [
    ["Instagram", safeUrl(c.instagram)],
    ["Facebook", safeUrl(c.facebook)],
  ].filter((s): s is [string, string] => Boolean(s[1]));

  const whatsButton = (label: string) =>
    whats
      ? `<a class="btn solto" href="${esc(whats)}" target="_blank" rel="noopener">${WHATSAPP_ICON}${esc(label)}</a>`
      : missing("WhatsApp da empresa");

  const nav = [
    on("services") && services.length && ['#servicos', "Serviços"],
    on("steps") && steps.length && ["#como-funciona", "Como funciona"],
    on("visit") && ["#visite", "Endereço e horário"],
  ].filter(Boolean) as [string, string][];

  const body = `<header>
<div class="wrap topo">
<a class="marca" href="#">${assets.logo ? `<img src="${esc(assets.logo)}" alt="">` : ""}<span>${textOr(c.name, "nome")}${where ? `<small>${esc(where)}</small>` : ""}</span></a>
<nav aria-label="Seções">${nav.map(([href, label]) => `<a href="${href}">${label}</a>`).join("")}</nav>
</div>
</header>
<main>
<div class="hero">
<div class="wrap hero-grid">
<div>
<h1>${textOr(c.headline, "título principal")}</h1>
${c.subheadline ? `<p class="lead">${esc(c.subheadline)}</p>` : ""}
</div>
<form class="os" id="orcamento">
<h2>${esc(c.form.title)}</h2>
<p class="sub">${esc(c.form.help)}</p>
<fieldset class="sintomas"><legend>Opções</legend>
${c.form.options.filter(Boolean).map((o) => `<label><input type="checkbox" value="${esc(o.toLocaleLowerCase("pt-BR"))}"><span>${esc(o)}</span></label>`).join("\n")}
</fieldset>
${c.form.fieldLabel ? `<label class="campo">${esc(c.form.fieldLabel)}<input type="text" placeholder="${esc(c.form.fieldPlaceholder)}" autocomplete="off" maxlength="80"></label>` : ""}
<button class="btn" type="submit">${WHATSAPP_ICON}${esc(c.form.button)}</button>
${c.whatsapp ? "" : `<p class="ajuda">${missing("WhatsApp da empresa")}</p>`}
</form>
</div>
<div class="faixa" aria-hidden="true"></div>
</div>
${
  on("services") && services.length
    ? `<section id="servicos"><div class="wrap">
<h2 class="titulo">Serviços</h2>
<ul class="servicos">
${services.map((s) => `<li><span class="porca" aria-hidden="true"></span><div><h3>${esc(s.name)}</h3>${s.description ? `<p>${esc(s.description)}</p>` : ""}</div></li>`).join("\n")}
</ul>
</div></section>`
    : ""
}
${
  on("steps") && steps.length
    ? `<section id="como-funciona" class="passos-sec"><div class="wrap">
<h2 class="titulo">Como funciona</h2>
<ol class="passos">
${steps.map((s) => `<li><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></li>`).join("\n")}
</ol>
</div></section>`
    : ""
}
${
  on("about")
    ? `<section id="sobre"><div class="wrap"><h2 class="titulo">Sobre a oficina</h2><p class="sobre">${textOr(c.about, "texto sobre a empresa")}</p></div></section>`
    : ""
}
${
  on("gallery") && assets.photos.length
    ? `<section id="fotos"><div class="wrap"><h2 class="titulo">Fotos</h2><div class="fotos">
${assets.photos.map((src, i) => `<img src="${esc(src)}" alt="Foto ${i + 1} de ${esc(c.name)}" loading="lazy">`).join("\n")}
</div></div></section>`
    : ""
}
${
  on("visit")
    ? `<section id="visite" class="visite"><div class="wrap visite-grid">
<div>
<h2 class="titulo">Endereço e horário</h2>
<p class="endereco">${textOr(c.address, "endereço")}${where ? `<br>${esc(where)} - ${esc(c.uf)}` : ""}</p>
<a class="link-mapa" href="${esc(mapsLink(c))}" target="_blank" rel="noopener">Abrir no Google Maps</a>
${c.phone ? `<p>Telefone: <a href="tel:+55${c.phone}">${phoneText(c.phone)}</a></p>` : ""}
${whatsButton("Chamar no WhatsApp")}
</div>
<div>
<table class="horario"><caption>Horário de atendimento</caption>
${c.hours.filter((h) => h.days).map((h) => `<tr><td>${esc(h.days)}</td><td>${textOr(h.time, "horário")}</td></tr>`).join("\n")}
</table>
${on("map") ? mapEmbed(c) : ""}
</div>
</div></section>`
    : ""
}
</main>
<footer class="rodape"><div class="wrap">${esc(c.name)}${where ? ` · ${esc(where)}` : ""}${social.map(([label, url]) => ` · <a href="${esc(url)}" target="_blank" rel="noopener">${label}</a>`).join("")}</div></footer>
${whats ? `<a class="flutuante" href="${esc(whats)}" target="_blank" rel="noopener" aria-label="Chamar no WhatsApp">${WHATSAPP_ICON}</a>` : ""}`;

  const css = `:root{--marca:${colors.primary};--marca-escura:${colors.primaryDark};--sobre-marca:${colors.onPrimary};--destaque:${colors.accent};--sobre-destaque:${colors.onAccent};--suave:${colors.soft};--tinta:${colors.ink};--cinza:#55606c;--display:"${font.display}","Arial Narrow",sans-serif;--texto:"${font.body}",system-ui,sans-serif}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;font-family:var(--texto);font-size:1.0625rem;line-height:1.55;color:var(--tinta);background:#fff;overflow-wrap:break-word}
a{color:inherit}
img{max-width:100%}
:focus-visible{outline:3px solid var(--destaque);outline-offset:3px}
.wrap{max-width:1120px;margin:0 auto;padding:0 20px}
header{background:var(--marca);color:var(--sobre-marca)}
.topo{display:flex;align-items:center;justify-content:space-between;gap:16px;padding-top:14px;padding-bottom:14px}
.marca{display:flex;align-items:center;gap:12px;font-family:var(--display);font-weight:800;font-size:1.5rem;text-decoration:none;line-height:1.05}
.marca img{width:52px;height:52px;object-fit:contain;background:#fff;border-radius:8px;padding:3px}
.marca small{display:block;font-family:var(--texto);font-weight:500;font-size:.8rem;opacity:.85;margin-top:4px}
.topo nav{display:flex;gap:22px;font-weight:500}
.topo nav a{text-decoration:none}
.topo nav a:hover{text-decoration:underline;text-underline-offset:4px}
.hero{background:var(--marca);color:var(--sobre-marca);padding-top:40px;overflow:hidden}
.hero-grid{display:grid;grid-template-columns:1.1fr .9fr;gap:48px;align-items:start;padding-bottom:64px}
.hero-grid>*{min-width:0}
.hero h1{font-family:var(--display);font-weight:800;font-size:clamp(2.4rem,7vw,5rem);line-height:.98;margin:0 0 20px}
.lead{font-size:1.2rem;max-width:34ch;margin:0}
.faixa{height:22px;background:repeating-linear-gradient(-45deg,var(--destaque) 0 22px,var(--tinta) 22px 44px)}
.os{background:#fff;color:var(--tinta);border-radius:4px;padding:26px 22px 22px;border-top:6px solid var(--destaque);box-shadow:0 18px 40px rgba(0,0,0,.3)}
.os h2{font-family:var(--display);font-weight:800;font-size:1.9rem;line-height:1.05;margin:0 0 6px}
.os .sub{color:var(--cinza);margin:0 0 18px;font-size:.95rem}
.sintomas{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 18px;padding:0;border:0}
.sintomas legend{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.sintomas label{cursor:pointer;position:relative}
.sintomas input{position:absolute;opacity:0}
.sintomas span{display:inline-block;padding:10px 14px;border:2px solid #d5d9de;border-radius:999px;font-weight:500;font-size:.95rem}
.sintomas input:checked+span{background:var(--marca);border-color:var(--marca);color:var(--sobre-marca)}
.sintomas input:focus-visible+span{outline:3px solid var(--destaque);outline-offset:2px}
.campo{display:grid;gap:6px;margin-bottom:18px;font-weight:600;font-size:.95rem}
.campo input{font:inherit;font-weight:400;font-size:1rem;width:100%;padding:11px 12px;border:2px solid #d5d9de;border-radius:6px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;width:100%;padding:15px 20px;background:var(--destaque);color:var(--sobre-destaque);font-family:var(--display);font-weight:800;font-size:1.25rem;text-decoration:none;border:0;border-radius:6px;cursor:pointer}
.btn:hover{filter:brightness(1.05)}
.btn svg{width:24px;height:24px;flex:none}
.btn.solto{width:auto}
.ajuda{margin:12px 0 0;font-size:.85rem}
section{padding:72px 0}
.titulo{font-family:var(--display);font-weight:800;font-size:clamp(2rem,5vw,3rem);line-height:1.05;margin:0 0 28px}
.servicos{display:grid;grid-template-columns:1fr 1fr;gap:0 56px;list-style:none;margin:0;padding:0}
.servicos li{display:flex;gap:16px;padding:20px 0;border-top:2px solid var(--suave)}
.porca{flex:none;width:26px;height:30px;margin-top:2px;background:var(--marca);clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%)}
.servicos h3{font-family:var(--display);font-weight:600;font-size:1.45rem;margin:0;line-height:1.2}
.servicos p{margin:4px 0 0;color:var(--cinza)}
.passos-sec{background:var(--suave)}
.passos{display:grid;grid-template-columns:repeat(4,1fr);gap:28px;list-style:none;margin:0;padding:0;counter-reset:passo}
.passos li{counter-increment:passo}
.passos li::before{content:counter(passo);display:block;font-family:var(--display);font-weight:800;font-size:3.6rem;line-height:1;margin-bottom:8px;border-bottom:6px solid var(--destaque);width:fit-content;padding:0 6px}
.passos h3{font-size:1.1rem;margin:0 0 6px}
.passos p{margin:0;color:var(--cinza)}
.sobre{max-width:65ch;white-space:pre-line;margin:0}
.fotos{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
.fotos img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:6px}
.visite{background:var(--marca);color:var(--sobre-marca)}
.visite-grid{display:grid;grid-template-columns:1fr 1fr;gap:48px}
.visite-grid>*{min-width:0}
.horario{width:100%;border-collapse:collapse}
.horario caption{text-align:left;padding-bottom:8px;font-weight:600}
.horario td{padding:10px 0;border-bottom:1px solid color-mix(in srgb,var(--sobre-marca) 22%,transparent)}
.horario td:last-child{text-align:right;font-weight:600}
.endereco{font-size:1.25rem;margin:0 0 16px}
.link-mapa{display:block;width:fit-content;font-weight:600;margin-bottom:24px}
.visite .btn{margin-top:8px}
.mapa{width:100%;height:260px;border:0;border-radius:6px;margin-top:24px;background:var(--suave)}
.rodape{background:var(--tinta);color:#c3ccd5;font-size:.9rem;padding:28px 0 96px}
.flutuante{display:none}
@media (max-width:860px){
.topo nav{display:none}
.hero-grid,.visite-grid,.servicos{grid-template-columns:1fr}
.hero-grid{gap:28px;padding-bottom:44px}
.passos{grid-template-columns:1fr 1fr}
.fotos{grid-template-columns:1fr 1fr}
section{padding:52px 0}
.flutuante{display:flex;position:fixed;right:14px;bottom:14px;width:56px;height:56px;border-radius:50%;background:var(--destaque);color:var(--sobre-destaque);align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(0,0,0,.3);z-index:40}
.flutuante svg{width:30px;height:30px}
}
@media (max-width:480px){.passos,.fotos{grid-template-columns:1fr}}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
`;

  return { body, css, fontsUrl: fontsUrl(c.fonts), schemaType: "AutoRepair" };
}
