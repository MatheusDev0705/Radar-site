import {
  LEAD_STATUS_LABELS,
  SITE_CLASS_LABELS,
  SOURCE_LABELS,
  formatAddress,
  type Business,
} from "./business";
import { formatDate } from "./dates";
import { searchLinks, whatsappUrl } from "./links";
import { formatPhone } from "./phone";

export type CsvValue = string | number | boolean | null | undefined;

function cell(value: CsvValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "Sim" : "Não";
  if (typeof value === "number") return String(value).replace(".", ",");
  // Texto que começa como fórmula não pode ser executado pelo Excel.
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** CSV para o Excel em português: UTF-8 com BOM, ";" e quebras CRLF. */
export function toCsv(header: string[], rows: CsvValue[][]): string {
  return "﻿" + [header, ...rows].map((row) => row.map(cell).join(";")).join("\r\n") + "\r\n";
}

export interface CsvContext {
  city: string;
  uf: string;
  niches: Record<string, { name: string; category: string }>;
}

const HEADER = [
  "Nome", "Nicho", "Categoria", "Endereço", "Bairro", "Cidade", "UF", "CEP", "Telefone",
  "É celular", "Link do WhatsApp", "E-mail", "CNPJ", "Aberta em", "Classe de site", "É rede",
  "Pontuação", "Status", "Google Maps", "Google", "Instagram", "Fontes", "Latitude", "Longitude",
];

export function businessesToCsv(businesses: Business[], context: (b: Business) => CsvContext): string {
  return toCsv(
    HEADER,
    businesses.map((b) => {
      const { city, uf, niches } = context(b);
      const phone = b.phones.find((p) => p.is_mobile && !p.accountant) ?? b.phones[0];
      const canMessage = phone?.is_mobile && !phone.accountant && !b.blocked;
      const links = searchLinks(b, city);
      return [
        b.name,
        niches[b.niche_slug]?.name ?? b.niche_slug,
        niches[b.niche_slug]?.category,
        formatAddress({ ...b, neighborhood: null }),
        b.neighborhood,
        city,
        uf,
        b.postcode,
        phone ? formatPhone(phone.national) : "",
        phone ? phone.is_mobile : null,
        canMessage ? whatsappUrl(phone.national, "") : "",
        b.email,
        b.cnpj,
        b.opened_on ? formatDate(b.opened_on) : "",
        SITE_CLASS_LABELS[b.site_class],
        b.is_chain && !b.not_chain,
        b.score,
        b.lead ? LEAD_STATUS_LABELS[b.lead.status] : "",
        links.maps,
        links.google,
        links.instagram,
        b.sources.map((s) => SOURCE_LABELS[s]).join(", "),
        b.lat,
        b.lon,
      ];
    }),
  );
}

export function downloadCsv(filename: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: filename });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
