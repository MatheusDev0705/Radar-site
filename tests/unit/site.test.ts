import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { defaultContent, pendingFields } from "@/lib/site/defaults";
import { singleFile, zipFile } from "@/lib/site/download";
import { lovablePrompt } from "@/lib/site/lovable";
import { renderSite } from "@/lib/site/render";
import { PALETTE_KEYS, colorsFor, contrast } from "@/lib/site/styles";
import { siteContentSchema, type SiteContent } from "@/lib/site/types";
import { NICHES, business } from "./factory";

const niche = NICHES.find((n) => n.slug === "oficina-mecanica")!;
const make = (changes = {}) =>
  siteContentSchema.parse(
    defaultContent({
      business: business({ name: "Oficina Exemplo", neighborhood: "Pilares", ...changes }),
      city: { name: "Rio de Janeiro", uf: "RJ" },
      niche: { slug: niche.slug, name: niche.name, services: niche.services, siteTemplate: "oficina" },
    }),
  );

const noImages = { logo: null, photos: [] };
const render = (c: SiteContent) => renderSite(c, { assets: noImages });
const jsonLd = (html: string) =>
  JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]) as Record<string, unknown>;

describe("conteúdo inicial do site", () => {
  it("usa os dados da empresa e marca o que falta", () => {
    const content = make({ phones: [], street: null });
    expect(content).toMatchObject({ name: "Oficina Exemplo", whatsapp: "", address: "" });
    expect(pendingFields(content)).toEqual([
      "WhatsApp (sem ele o botão não funciona)",
      "Endereço",
      "Horário de atendimento",
    ]);
    const html = render(content);
    expect(html).toContain("Preencher: endereço");
    expect(html).toContain("Preencher: horário");
    // Sem WhatsApp não há link de conversa.
    expect(html).not.toContain('href="https://wa.me/');
  });

  it("não usa telefone de contador", () => {
    const content = make({ phones: [{ national: "21987654321", is_mobile: true, inferred: false, accountant: true }] });
    expect(content.whatsapp).toBe("");
  });

  it("não inventa avaliações, tempo de casa, preços, garantias ou prêmios", () => {
    const html = render(make());
    expect(html.replace(/<style>[\s\S]*?<\/style>/, "")).not.toMatch(
      /avaliaç|estrelas|anos de|garantia|parcel|prêmio|R\$|melhor oficina|nota fiscal|de confiança/i,
    );
  });
});

describe("página gerada", () => {
  it("tem título, descrição, Open Graph e dados estruturados", () => {
    const html = render(make());
    expect(html).toContain("<title>Oficina Exemplo | Oficina mecânica em Pilares, Rio de Janeiro</title>");
    expect(html).toMatch(/<meta name="description" content="Oficina mecânica em Pilares, Rio de Janeiro\./);
    expect(html).toContain('property="og:title"');
    expect(jsonLd(html)).toMatchObject({
      "@type": "AutoRepair",
      telephone: "+5521987654321",
      address: { addressLocality: "Rio de Janeiro", streetAddress: "Rua A, 10" },
    });
    expect(html).toContain("openstreetmap.org/export/embed.html");
    expect(html).toContain("https://wa.me/5521987654321?text=");
  });

  it("escapa tudo o que vem de fora", () => {
    const attack = '</script><img src=x onerror="alert(1)">';
    const content = { ...make({ name: attack }), instagram: "javascript:alert(1)" };
    content.services = [{ name: attack, description: attack }];
    content.form.options = [attack];
    const html = render(content);
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("javascript:");
    expect(jsonLd(html).name).toBe(attack.slice(0, 120));
  });

  it("liga e desliga seções", () => {
    const content = make();
    content.sections = { services: false, steps: false, about: true, gallery: false, visit: false, map: false };
    const html = render(content);
    expect(html).not.toContain('id="servicos"');
    expect(html).not.toContain('id="visite"');
    expect(html).not.toContain("<iframe");
    expect(html).toContain("Preencher: texto sobre a empresa");
  });

  it("aceita todas as paletas com texto legível", () => {
    for (const key of PALETTE_KEYS) {
      for (const custom of ["#ffffff", "#000000", "#f2b705", "#777777"]) {
        const colors = colorsFor(key, custom);
        expect(contrast(colors.primary, colors.onPrimary), `${key} ${custom}`).toBeGreaterThan(4);
        expect(contrast(colors.accent, colors.onAccent), `${key} ${custom}`).toBeGreaterThan(4);
      }
    }
  });

  it("só a prévia tem faixa, botão, noindex e contador", () => {
    const preview = renderSite(make(), {
      assets: noImages,
      preview: { ownerName: "Carlos", ownerWhatsapp: "21911112222", trackUrl: "/api/p/abc" },
    });
    expect(preview).toContain("Prévia feita por Carlos");
    expect(preview).toContain('content="noindex, nofollow"');
    expect(preview).toContain(
      `https://wa.me/5521911112222?text=${encodeURIComponent("Oi, Carlos! Vi a prévia do site da Oficina Exemplo e quero esse site.").replace(/'/g, "&#39;")}`,
    );
    expect(preview).toContain("sendBeacon");
    const clean = singleFile(make(), noImages);
    for (const word of ["Prévia feita", "Quero esse site", "noindex", "sendBeacon", 'id="previa"']) {
      expect(clean).not.toContain(word);
    }
  });
});

describe("download e Lovable", () => {
  const image = { bytes: new Uint8Array([1, 2, 3]), type: "image/webp" };

  it("embute as imagens no arquivo único", () => {
    const html = singleFile(make(), { logo: image, photos: [image] });
    expect(html).toContain("data:image/webp;base64,AQID");
  });

  it("monta o zip com a pasta de imagens", () => {
    const files = unzipSync(zipFile(make(), { logo: image, photos: [image, image] }));
    expect(Object.keys(files).sort()).toEqual([
      "imagens/foto-1.webp",
      "imagens/foto-2.webp",
      "imagens/logo.webp",
      "index.html",
    ]);
    expect(strFromU8(files["index.html"])).toContain('src="imagens/foto-2.webp"');
  });

  it("leva as mesmas escolhas e a regra de não inventar", () => {
    const content = { ...make(), palette: "graxa" as const, fonts: "moderna" as const };
    const prompt = lovablePrompt(content);
    for (const part of ["Não invente", "#232323", "#ff6b35", "Space Grotesk", "Oficina Exemplo", "Barulho no freio", "https://wa.me/5521987654321", "[PREENCHER — não invente]"]) {
      expect(prompt).toContain(part);
    }
  });
});
