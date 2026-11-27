/**
 * Transforma os arquivos da Receita nas linhas da tabela cnpj_establishments.
 * Três passadas, para caber na memória:
 *   1. escolhe os estabelecimentos do filtro;
 *   2. conta, entre todos os ativos, telefones, e-mails, nomes e filiais;
 *   3. busca a razão social só das empresas escolhidas.
 * O arquivo de sócios nunca é lido.
 */
import { CATEGORIES } from "../../data/niches";
import { matchCnae } from "../../src/lib/cnpj/match";
import {
  cityKey,
  cleanName,
  matchCities,
  parseEstablishment,
  titleCase,
  type Establishment,
} from "../../src/lib/cnpj/parse";
import { toNicheRows } from "../../src/lib/niche-rows";
import { normalizePhone } from "../../src/lib/phone";
import { normalizeText } from "../../src/lib/text";
import { passes, type Options } from "./options";

/** Mesmo telefone ou e-mail em tantas empresas: provável contador. */
export const ACCOUNTANT_LIMIT = 5;
/** Mesma raiz com tantos estabelecimentos, ou mesmo nome em tantas empresas: rede. */
export const CHAIN_LIMIT = 3;

export interface Sources {
  /** Registros de todos os arquivos de estabelecimentos (lidos duas vezes). */
  establishments: () => AsyncIterable<string[]>;
  companies: () => AsyncIterable<string[]>;
  /** [código, nome] da tabela de municípios da Receita. */
  cities: () => AsyncIterable<string[]>;
}

export interface CnpjRow {
  cnpj: string;
  root: string;
  name: string;
  legal_name: string | null;
  niche_slugs: string[];
  main_cnae: string;
  uf: string;
  ibge_code: number;
  street: string | null;
  house_number: string | null;
  complement: string | null;
  neighborhood: string | null;
  neighborhood_key: string | null;
  postcode: string | null;
  phones: string[];
  accountant_phones: string[];
  email: string | null;
  accountant_email: boolean;
  opened_on: string | null;
  root_branches: number;
  name_companies: number;
  reference: string;
}

/** Conta até o limite; guardar mais que isso não muda nada. */
function addCapped(map: Map<string, Set<string>>, key: string, value: string, cap: number) {
  const set = map.get(key);
  if (set && set.size < cap) set.add(value);
}

export async function buildRows(
  sources: Sources,
  config: Options,
  ibge: { ibge_code: number; name: string; uf: string }[],
  aliases: Record<string, number>,
  reference: string,
  log: (text: string) => void = () => {},
) {
  const niches = toNicheRows(CATEGORIES);
  const wantedCodes = new Set(niches.flatMap((n) => n.cnae_rules.map((r) => r.code)));

  const cityNames = new Map<string, string>();
  for await (const [code, name] of sources.cities()) cityNames.set(code, name);

  log("Passada 1 de 3: escolhendo os estabelecimentos…");
  const chosen: Establishment[] = [];
  let read = 0;
  for await (const fields of sources.establishments()) {
    if (++read % 5_000_000 === 0) log(`  ${read.toLocaleString("pt-BR")} lidos, ${chosen.length} no filtro`);
    // Descarte barato antes de interpretar a linha inteira.
    if (Number(fields[5]) !== 2 || !config.states.includes(fields[19])) continue;
    const item = parseEstablishment(fields);
    if (!passes(item, config)) continue;
    const codes = config.secondary ? [item.mainCnae, ...item.secondaryCnaes] : [item.mainCnae];
    if (codes.some((c) => wantedCodes.has(c))) chosen.push(item);
  }
  log(`  ${chosen.length.toLocaleString("pt-BR")} estabelecimentos no filtro.`);

  const nameKey = (uf: string, name: string) => `${uf}|${normalizeText(name)}`;
  const phones = new Map<string, Set<string>>();
  const emails = new Map<string, Set<string>>();
  const names = new Map<string, Set<string>>();
  const branches = new Map<string, number>();
  for (const item of chosen) {
    item.phones.forEach((p) => phones.set(normalizePhone(p)!.national, new Set()));
    if (item.email) emails.set(item.email, new Set());
    if (item.tradeName) names.set(nameKey(item.uf, item.tradeName), new Set());
    branches.set(item.root, 0);
  }

  log("Passada 2 de 3: procurando telefones de contador e redes…");
  for await (const f of sources.establishments()) {
    if (Number(f[5]) !== 2) continue;
    const root = f[0].toUpperCase();
    const count = branches.get(root);
    if (count !== undefined) branches.set(root, count + 1);
    for (const [ddd, number] of [[f[21], f[22]], [f[23], f[24]]]) {
      if (!number) continue;
      const phone = normalizePhone(`${ddd.trim()}${number.trim()}`);
      if (phone) addCapped(phones, phone.national, root, ACCOUNTANT_LIMIT);
    }
    if (f[27]) addCapped(emails, f[27].trim().toLowerCase(), root, ACCOUNTANT_LIMIT);
    if (f[4]) addCapped(names, nameKey(f[19], cleanName(f[4])), root, CHAIN_LIMIT);
  }

  log("Passada 3 de 3: buscando as razões sociais…");
  const legal = new Map<string, string>();
  for await (const [root, name] of sources.companies()) {
    const key = root.toUpperCase();
    if (branches.has(key)) legal.set(key, cleanName(name));
  }

  const cityList = new Map<string, { rfCode: string; name: string; uf: string }>();
  for (const item of chosen) {
    cityList.set(item.rfCity, { rfCode: item.rfCity, name: cityNames.get(item.rfCity) ?? "", uf: item.uf });
  }
  const cities = matchCities([...cityList.values()], ibge, aliases);

  const rows: CnpjRow[] = [];
  for (const item of chosen) {
    const legalName = legal.get(item.root) ?? "";
    // O nome fantasia tem preferência.
    const name = item.tradeName || legalName;
    const codes = config.secondary ? [item.mainCnae, ...item.secondaryCnaes] : [item.mainCnae];
    const slugs = matchCnae(codes, `${item.tradeName} ${legalName}`, niches);
    const ibgeCode = cities.codes.get(item.rfCity);
    if (!name || slugs.length === 0 || !ibgeCode) continue;

    const shared = (map: Map<string, Set<string>>, key: string) =>
      (map.get(key)?.size ?? 0) >= ACCOUNTANT_LIMIT;
    rows.push({
      cnpj: item.cnpj,
      root: item.root,
      name: titleCase(name).slice(0, 200),
      legal_name: item.tradeName && legalName ? titleCase(legalName).slice(0, 200) : null,
      niche_slugs: slugs,
      main_cnae: item.mainCnae,
      uf: item.uf,
      ibge_code: ibgeCode,
      street: item.street ? titleCase(item.street) : null,
      house_number: item.number || null,
      complement: item.complement ? titleCase(item.complement) : null,
      neighborhood: item.neighborhood ? titleCase(item.neighborhood) : null,
      neighborhood_key: item.neighborhood ? cityKey(item.neighborhood) : null,
      postcode: item.postcode || null,
      phones: item.phones,
      accountant_phones: item.phones
        .map((p) => normalizePhone(p)!.national)
        .filter((p) => shared(phones, p)),
      email: item.email,
      accountant_email: item.email ? shared(emails, item.email) : false,
      opened_on: item.openedOn,
      root_branches: branches.get(item.root) ?? 1,
      name_companies: item.tradeName ? (names.get(nameKey(item.uf, item.tradeName))?.size ?? 1) : 1,
      reference,
    });
  }
  return { rows, unmatched: cities.unmatched.map((c) => ({ ...c, name: c.name || "(sem nome)" })) };
}
