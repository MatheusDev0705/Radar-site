import type { BusinessData, BusinessPhone } from "./business";
import { distanceMeters } from "./geo";
import { normalizeText } from "./text";

const LEGAL_WORDS = new Set(["ltda", "me", "eireli", "epp", "mei", "limitada", "sa"]);
const MAX_DISTANCE = 100;

/** Nome sem acento, pontuação e termos societários. */
export function comparableName(name: string): string {
  return normalizeText(name)
    .replace(/s[./]a\b/g, "sa")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((word) => word && !LEGAL_WORDS.has(word))
    .join(" ");
}

function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[b.length];
}

export function similarNames(a: string, b: string): boolean {
  const x = comparableName(a).replace(/ /g, "");
  const y = comparableName(b).replace(/ /g, "");
  if (!x || !y) return false;
  if (x === y) return true;
  return 1 - editDistance(x, y) / Math.max(x.length, y.length) >= 0.85;
}

export interface Matchable extends BusinessData {
  externalIds: string[];
}

/** Mesma empresa: mesma origem, mesmo telefone, mesmo CNPJ ou nome parecido por perto. */
export function isSameBusiness(a: Matchable, b: Matchable): boolean {
  if (a.externalIds.some((id) => b.externalIds.includes(id))) return true;
  if (a.cnpj && b.cnpj) {
    if (a.cnpj === b.cnpj) return true;
  }
  // Telefone de contador aparece em muitas empresas e não identifica nenhuma.
  const numbers = new Set(a.phones.filter((p) => !p.accountant).map((p) => p.national));
  if (b.phones.some((p) => !p.accountant && numbers.has(p.national))) return true;

  if (a.lat === null || a.lon === null || b.lat === null || b.lon === null) return false;
  return (
    distanceMeters({ lat: a.lat, lon: a.lon }, { lat: b.lat, lon: b.lon }) <= MAX_DISTANCE &&
    similarNames(a.name, b.name)
  );
}

function mergePhones(a: BusinessPhone[], b: BusinessPhone[]): BusinessPhone[] {
  const result = new Map(a.map((p) => [p.national, p]));
  for (const phone of b) {
    const current = result.get(phone.national);
    result.set(phone.national, {
      ...phone,
      // Basta uma fonte mostrar o número completo para ele deixar de ser inferido.
      inferred: current ? current.inferred && phone.inferred : phone.inferred,
      accountant: Boolean(current?.accountant || phone.accountant),
    });
  }
  return [...result.values()].sort((x, y) => Number(y.isMobile) - Number(x.isMobile));
}

/**
 * Junta dois registros. `fresh` é a informação nova da mesma origem (substitui
 * os campos que ela traz); quando falso, só preenche o que estava vazio.
 */
export function mergeBusiness(current: Matchable, incoming: Matchable, fresh: boolean): Matchable {
  const [first, second] = fresh ? [incoming, current] : [current, incoming];
  const pick = <K extends keyof BusinessData>(key: K): BusinessData[K] =>
    first[key] ?? second[key];

  return {
    name: first.name,
    street: pick("street"),
    houseNumber: first.street ? first.houseNumber : second.houseNumber,
    complement: pick("complement"),
    neighborhood: pick("neighborhood"),
    postcode: pick("postcode"),
    lat: pick("lat"),
    lon: pick("lon"),
    email: pick("email"),
    website: pick("website"),
    links: [...new Set([...current.links, ...incoming.links])],
    cnpj: pick("cnpj"),
    openedOn: pick("openedOn"),
    phones: mergePhones(current.phones, incoming.phones),
    brand: pick("brand"),
    emailAccountant: Boolean(first.email ? first.emailAccountant : second.emailAccountant),
    externalIds: [...new Set([...current.externalIds, ...incoming.externalIds])],
  };
}
