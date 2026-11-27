import type { Candidate } from "../osm-candidate";
import { normalizePhone } from "../phone";

/** Linha da tabela cnpj_establishments. */
export interface CnpjRecord {
  cnpj: string;
  name: string;
  legal_name: string | null;
  niche_slugs: string[];
  ibge_code: number;
  street: string | null;
  house_number: string | null;
  complement: string | null;
  neighborhood: string | null;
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

function chainHint(row: CnpjRecord): string | null {
  if (row.root_branches >= 3) {
    return `A mesma raiz de CNPJ tem ${row.root_branches} estabelecimentos ativos.`;
  }
  return row.name_companies >= 3
    ? "O mesmo nome fantasia aparece em 3 ou mais CNPJs no estado."
    : null;
}

export function cnpjCandidate(row: CnpjRecord): Candidate {
  const accountant = new Set(row.accountant_phones);
  const phones = row.phones
    .map(normalizePhone)
    .filter((p) => p !== null)
    .map((p) => ({ ...p, accountant: accountant.has(p.national) }))
    .sort((a, b) => Number(b.isMobile) - Number(a.isMobile));

  return {
    source: "cnpj",
    externalId: row.cnpj,
    nicheSlugs: row.niche_slugs,
    ibgeCode: row.ibge_code,
    chainHint: chainHint(row),
    name: row.name,
    street: row.street,
    houseNumber: row.house_number,
    complement: row.complement,
    neighborhood: row.neighborhood,
    postcode: row.postcode,
    // A Receita não informa coordenadas.
    lat: null,
    lon: null,
    email: row.email,
    emailAccountant: row.accountant_email,
    website: null,
    links: [],
    cnpj: row.cnpj,
    openedOn: row.opened_on,
    phones,
    brand: null,
    raw: { legal_name: row.legal_name, reference: row.reference },
  };
}
