import { GENERIC_FORM, SITE_FORMS } from "@data/site-forms";
import type { SiteTemplate } from "@data/niches/types";
import { formatAddress, type Business } from "@/lib/business";
import type { SiteContent } from "./types";

export interface SiteSource {
  business: Business;
  city: { name: string; uf: string };
  niche: { slug: string; name: string; services: string[]; siteTemplate: SiteTemplate };
}

const social = (links: string[], domain: string) =>
  links.find((l) => l.startsWith("http") && new URL(l).hostname.endsWith(domain)) ?? "";

/**
 * Conteúdo inicial: só dados reais da empresa. O que não é conhecido fica
 * vazio e aparece marcado para preencher. Nada de avaliações, anos de casa,
 * preços, garantias ou prêmios.
 */
export function defaultContent({ business, city, niche }: SiteSource): SiteContent {
  const usable = business.phones.filter((p) => !p.accountant);
  const mobile = usable.find((p) => p.is_mobile);
  const landline = usable.find((p) => !p.is_mobile);
  const form = SITE_FORMS[niche.slug] ?? { ...GENERIC_FORM, options: niche.services.slice(0, 8) };
  const place = business.neighborhood || city.name;

  return {
    template: niche.siteTemplate,
    niche: niche.slug,
    nicheName: niche.name,
    name: business.name.slice(0, 120),
    neighborhood: business.neighborhood ?? "",
    city: city.name,
    uf: city.uf,
    address: business.street ? formatAddress({ ...business, neighborhood: null }) : "",
    postcode: business.postcode ?? "",
    lat: business.lat,
    lon: business.lon,
    whatsapp: mobile?.national ?? "",
    phone: landline?.national ?? "",
    email: business.email ?? "",
    instagram: social(business.links, "instagram.com"),
    facebook: social(business.links, "facebook.com"),

    headline: `${niche.name} · ${place}`.slice(0, 120),
    subheadline: "Conte o que você precisa e mande a mensagem pronta pelo WhatsApp.",
    about: "",
    form: { ...form, options: [...form.options] },
    services: niche.services.slice(0, 20).map((name) => ({ name, description: "" })),
    steps: [
      { title: "Chame no WhatsApp", text: "Conte o que está acontecendo." },
      { title: "Combine o horário", text: "Acerte o melhor dia para levar o carro." },
      { title: "Peça o orçamento", text: "Tire as dúvidas sobre valor e prazo antes de aprovar." },
      { title: "Acompanhe", text: "Fale pela mesma conversa até a retirada." },
    ],
    hours: [
      { days: "Segunda a sexta", time: "" },
      { days: "Sábado", time: "" },
      { days: "Domingo e feriado", time: "" },
    ],
    sections: { services: true, steps: true, about: false, gallery: true, visit: true, map: true },
    palette: "macacao",
    customColor: "#1f3a5f",
    fonts: "oficina",
    logo: null,
    photos: [],
  };
}

/** Informações que ainda faltam e aparecem marcadas no site. */
export function pendingFields(content: SiteContent): string[] {
  const pending: string[] = [];
  if (!content.name) pending.push("Nome da empresa");
  if (!content.whatsapp) pending.push("WhatsApp (sem ele o botão não funciona)");
  if (content.sections.visit && !content.address) pending.push("Endereço");
  if (content.sections.visit && content.hours.some((h) => h.days && !h.time)) pending.push("Horário de atendimento");
  if (content.sections.about && !content.about) pending.push("Texto sobre a empresa");
  return pending;
}
