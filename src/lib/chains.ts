import { normalizeText } from "./text";

export interface BrandEntry {
  name: string;
  /** Categorias de nicho em que a marca vale; vazio vale em todas. */
  categories: string[];
}

export interface ChainList {
  brands: BrandEntry[];
  /** Nomes da lista pública que são genéricos demais no Brasil. */
  ignore: string[];
}

export const brandKey = (name: string) =>
  normalizeText(name)
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export function createChainDetector(list: ChainList) {
  const ignored = new Set(list.ignore.map(brandKey));
  const entries = list.brands
    .map((b) => ({ ...b, key: brandKey(b.name) }))
    .filter((b) => b.key.length >= 3 && !ignored.has(b.key));

  /** Motivo para considerar a empresa uma rede, ou null. */
  return function chainReason(
    business: { name: string; brand: string | null },
    category: string,
  ): string | null {
    if (business.brand) return `No OpenStreetMap está marcada com a marca ${business.brand}.`;

    const name = brandKey(business.name);
    const found = entries.find(
      (b) =>
        (b.categories.length === 0 || b.categories.includes(category)) &&
        // Nome igual; marcas de duas ou mais palavras também valem no começo.
        (name === b.key || (b.key.includes(" ") && name.startsWith(`${b.key} `))),
    );
    return found ? `O nome está na lista de marcas conhecidas (${found.name}).` : null;
  };
}
