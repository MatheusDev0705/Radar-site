/**
 * Leitura dos arquivos de dados abertos do CNPJ.
 * Layout: https://www.gov.br/receitafederal/dados/cnpj-metadados.pdf
 * Texto em latin1, campos entre aspas, separados por ";".
 */
import { normalizePhone } from "../phone";
import { normalizeText } from "../text";

export const ESTABLISHMENT_FIELDS = 30;
export const COMPANY_FIELDS = 7;

/** Separa uma linha. Devolve null enquanto ela não tiver todos os campos. */
export function splitLine(line: string, fields: number): string[] | null {
  const text = line.endsWith("\r") ? line.slice(0, -1) : line;
  if (text.length < 2 || !text.startsWith('"') || !text.endsWith('"')) return null;
  const parts = text.slice(1, -1).split('";"');
  // O banco recusa o caractere nulo, que aparece em alguns registros.
  return parts.length === fields
    ? parts.map((p) => p.replaceAll("\u0000", "").replaceAll('""', '"'))
    : null;
}

function isCpf(digits: string): boolean {
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;
  const check = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i++) sum += Number(digits[i]) * (length + 1 - i);
    return ((sum * 10) % 11) % 10;
  };
  return check(9) === Number(digits[9]) && check(10) === Number(digits[10]);
}

const FORMATTED = /\d{3}[.\s]?\d{3}[.\s]?\d{3}[-.\s/]?\d{2}/g;

/**
 * Tira CPF (e o número que alguns MEIs levam no começo) de um nome.
 * Qualquer sequência de 11 dígitos no fim é removida, válida ou não.
 */
export function cleanName(raw: string): string {
  return raw
    .replace(/^\s*\d{2}\.\d{3}\.\d{3}\s+/, "")
    .replace(new RegExp(`[\\s\\-./|]*(?:CPF[\\s:]*)?${FORMATTED.source}\\s*$`, "i"), "")
    .replace(FORMATTED, (match) => (isCpf(match.replace(/\D/g, "")) ? "" : match))
    .replace(/\bCPF[\s:]*$/i, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s\-./|]+|[\s\-/|]+$/g, "")
    .trim();
}

/** E-mail válido, em minúsculas e sem CPF dentro. */
export function cleanEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  if (!/^[^@\s;,]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)) return null;
  return (email.match(/\d{11}/g) ?? []).some(isCpf) ? null : email;
}

/** "20240131" → "2024-01-31", ou null. */
export function parseDate(raw: string): string | null {
  const match = raw.match(/^(19|20)(\d{2})(\d{2})(\d{2})$/);
  if (!match) return null;
  const iso = `${match[1]}${match[2]}-${match[3]}-${match[4]}`;
  return Number.isNaN(Date.parse(iso)) ? null : iso;
}

export interface Establishment {
  cnpj: string;
  root: string;
  tradeName: string;
  active: boolean;
  openedOn: string | null;
  mainCnae: string;
  secondaryCnaes: string[];
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  postcode: string;
  uf: string;
  /** Código de município da Receita (não é o do IBGE). */
  rfCity: string;
  phones: string[];
  email: string | null;
}

/** Posições conforme o dicionário oficial. */
export function parseEstablishment(f: string[]): Establishment {
  const type = f[13].trim();
  const street = f[14].trim();
  // Guarda o número como veio, para saber depois se o 9 foi acrescentado.
  const phones = [
    [f[21], f[22]],
    [f[23], f[24]],
  ]
    .map(([ddd, number]) => `${ddd.trim()}${number.trim()}`)
    .filter((n) => normalizePhone(n) !== null);
  return {
    // Texto: desde julho de 2026 há CNPJ com letras.
    cnpj: `${f[0]}${f[1]}${f[2]}`.toUpperCase(),
    root: f[0].toUpperCase(),
    tradeName: cleanName(f[4]),
    active: Number(f[5]) === 2,
    openedOn: parseDate(f[10]),
    mainCnae: f[11].trim(),
    secondaryCnaes: f[12].split(",").map((c) => c.trim()).filter(Boolean),
    street: street && type && !street.startsWith(`${type} `) ? `${type} ${street}` : street,
    number: f[15].trim() === "S/N" ? "" : f[15].trim(),
    complement: f[16].replace(/\s+/g, " ").trim(),
    neighborhood: f[17].trim(),
    postcode: f[18].trim(),
    uf: f[19].trim(),
    rfCity: f[20].trim(),
    phones: [...new Set(phones)],
    email: cleanEmail(f[27]),
  };
}

const SMALL = new Set(["de", "da", "do", "das", "dos", "e", "em", "com", "para"]);

/** Os arquivos vêm em maiúsculas; deixa legível. */
export function titleCase(text: string): string {
  return text
    .toLocaleLowerCase("pt-BR")
    .split(" ")
    .map((word, i) =>
      i > 0 && SMALL.has(word) ? word : word.charAt(0).toLocaleUpperCase("pt-BR") + word.slice(1),
    )
    .join(" ");
}

/** Chave para casar nomes de município: sem acento, apóstrofo ou hífen. */
export const cityKey = (name: string) =>
  normalizeText(name).replace(/['’`]/g, "").replace(/-/g, " ").replace(/\s+/g, " ");

export interface CityMatch {
  codes: Map<string, number>;
  unmatched: { rfCode: string; name: string; uf: string }[];
}

/** Casa o código da Receita com o do IBGE por nome e UF. */
export function matchCities(
  receita: { rfCode: string; name: string; uf: string }[],
  ibge: { ibge_code: number; name: string; uf: string }[],
  aliases: Record<string, number> = {},
): CityMatch {
  const byKey = new Map(ibge.map((c) => [`${c.uf}|${cityKey(c.name)}`, c.ibge_code]));
  const codes = new Map<string, number>();
  const unmatched: CityMatch["unmatched"] = [];
  for (const city of receita) {
    const key = `${city.uf}|${cityKey(city.name)}`;
    const code = aliases[key] ?? byKey.get(key);
    if (code) codes.set(city.rfCode, code);
    else unmatched.push(city);
  }
  return { codes, unmatched };
}
