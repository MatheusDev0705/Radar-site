import type { Establishment } from "../../src/lib/cnpj/parse";

export interface Options {
  states: string[];
  /** 0 = qualquer data de abertura. */
  years: number;
  /** Considera também os CNAEs secundários. */
  secondary: boolean;
  month: string | null;
  folder: string;
}

const value = (name: string) => {
  const index = process.argv.indexOf(name);
  return index > 0 ? process.argv[index + 1] : undefined;
};

export function options(): Options {
  const states = (value("--uf") ?? "RJ").toUpperCase().split(",");
  const years = Number(value("--anos") ?? 5);
  const month = value("--mes") ?? null;
  if (states.some((s) => !/^[A-Z]{2}$/.test(s))) throw new Error("Use --uf com siglas, como RJ,SP.");
  if (!Number.isInteger(years) || years < 0) throw new Error("Use --anos com um número inteiro.");
  if (month && !/^\d{4}-\d{2}$/.test(month)) throw new Error("Use --mes no formato aaaa-mm.");
  return {
    states,
    years,
    secondary: process.argv.includes("--secundarios"),
    month,
    folder: value("--pasta") ?? "dados-cnpj",
  };
}

/** Ativa, numa UF escolhida e aberta dentro do prazo. */
export function passes(item: Establishment, config: Options, now = new Date()): boolean {
  if (!item.active || !config.states.includes(item.uf)) return false;
  if (config.years === 0) return true;
  const since = new Date(now);
  since.setFullYear(since.getFullYear() - config.years);
  return Boolean(item.openedOn && Date.parse(item.openedOn) >= since.getTime());
}
