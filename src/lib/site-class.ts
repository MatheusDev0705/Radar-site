import type { SiteClass } from "./business";

/** Domínios que não contam como site próprio: redes, mensagens e marketplaces. */
const SOCIAL_DOMAINS: Record<string, string> = {
  "instagram.com": "Instagram",
  "facebook.com": "Facebook",
  "fb.com": "Facebook",
  "fb.me": "Facebook",
  "m.me": "Facebook",
  "tiktok.com": "TikTok",
  "youtube.com": "YouTube",
  "youtu.be": "YouTube",
  "twitter.com": "X",
  "x.com": "X",
  "linkedin.com": "LinkedIn",
  "linktr.ee": "Linktree",
  "linkr.bio": "página de links",
  "beacons.ai": "página de links",
  "bio.link": "página de links",
  "wa.me": "WhatsApp",
  "whatsapp.com": "WhatsApp",
  "wa.link": "WhatsApp",
  "t.me": "Telegram",
  "ifood.com.br": "iFood",
  "anota.ai": "cardápio on-line",
  "goomer.app": "cardápio on-line",
  "rappi.com.br": "Rappi",
  "99food.com": "99Food",
  "booksy.com": "Booksy",
  "trinks.com": "Trinks",
  "doctoralia.com.br": "Doctoralia",
  "boaconsulta.com": "BoaConsulta",
  "olx.com.br": "OLX",
  "mercadolivre.com.br": "Mercado Livre",
  "shopee.com.br": "Shopee",
  "getninjas.com.br": "GetNinjas",
  "google.com": "Google",
  "goo.gl": "Google",
  "g.page": "Google",
  "business.site": "página do Google",
  "tripadvisor.com.br": "Tripadvisor",
  "tripadvisor.com": "Tripadvisor",
};

/** E-mails desses provedores não indicam domínio próprio. */
const FREE_EMAIL = new Set([
  "gmail.com", "googlemail.com", "hotmail.com", "hotmail.com.br", "outlook.com",
  "outlook.com.br", "live.com", "msn.com", "yahoo.com", "yahoo.com.br", "ymail.com",
  "icloud.com", "me.com", "bol.com.br", "uol.com.br", "terra.com.br", "ig.com.br",
  "globo.com", "globomail.com", "oi.com.br", "r7.com", "zipmail.com.br", "protonmail.com",
  "proton.me", "aol.com", "superig.com.br", "ibest.com.br", "click21.com.br", "zoho.com",
]);

/** Endereço completo a partir do que a fonte informou, ou null se não for um. */
export function toUrl(raw: string): URL | null {
  const text = raw.trim();
  if (!text || /\s/.test(text) || text.startsWith("@")) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
    return /^https?:$/.test(url.protocol) && url.hostname.includes(".") ? url : null;
  } catch {
    return null;
  }
}

/** Nome da rede quando o endereço não é um site próprio. */
export function socialName(url: URL): string | null {
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  const domain = Object.keys(SOCIAL_DOMAINS).find((d) => host === d || host.endsWith(`.${d}`));
  return domain ? SOCIAL_DOMAINS[domain] : null;
}

export function emailDomain(email: string | null): string | null {
  const match = email?.trim().toLowerCase().match(/^[^@\s]+@([a-z0-9.-]+\.[a-z]{2,})$/);
  return match ? match[1] : null;
}

/** Domínio próprio do e-mail (que vale a pena conferir), ou null. */
export function ownEmailDomain(email: string | null): string | null {
  const domain = emailDomain(email);
  return domain && !FREE_EMAIL.has(domain) ? domain : null;
}

export interface Classification {
  siteClass: SiteClass;
  reason: string;
}

export interface SiteInput {
  website: string | null;
  links: string[];
  email: string | null;
  /** null: ainda não conferido. */
  domainOpensSite?: boolean | null;
}

export function classifySite({ website, links, email, domainOpensSite = null }: SiteInput): Classification {
  const urls = [website, ...links].map((v) => (v ? toUrl(v) : null)).filter((u) => u !== null);
  const own = urls.find((u) => !socialName(u));
  if (own) {
    return { siteClass: "site", reason: `A fonte indica o site ${own.hostname}.` };
  }

  const domain = ownEmailDomain(email);
  if (domain && domainOpensSite === true) {
    return { siteClass: "site", reason: `O domínio do e-mail (${domain}) abre um site.` };
  }
  if (domain && domainOpensSite === null) {
    return { siteClass: "verify", reason: `O e-mail usa o domínio próprio ${domain}.` };
  }

  const closed = domain ? ` O domínio ${domain} não abriu um site.` : "";
  const networks = [...new Set(urls.map((u) => socialName(u)!))];
  // Um link como "@loja" conta como rede, mesmo sem endereço completo.
  if (networks.length === 0 && links.length > 0) networks.push("redes sociais");
  if (networks.length > 0) {
    return { siteClass: "social", reason: `Só achamos ${networks.join(", ")}.${closed}` };
  }
  return { siteClass: "none", reason: `Nenhuma fonte indica site.${closed}` };
}
