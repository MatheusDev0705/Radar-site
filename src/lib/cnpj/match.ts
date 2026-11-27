import type { CnaeRule } from "@data/niches/types";
import { normalizeText } from "../text";

export interface CnaeNiche {
  slug: string;
  cnae_rules: CnaeRule[];
}

/**
 * Nichos de uma empresa pelo CNAE. Para cada código, vence a regra que exige
 * uma palavra do nome; sem nenhuma, vale o nicho que fica com o restante.
 */
export function matchCnae(codes: string[], name: string, niches: CnaeNiche[]): string[] {
  const text = normalizeText(name);
  const result = new Set<string>();
  for (const code of codes) {
    const specific: string[] = [];
    const general: string[] = [];
    for (const niche of niches) {
      for (const rule of niche.cnae_rules.filter((r) => r.code === code)) {
        if (!rule.nameKeywords) general.push(niche.slug);
        else if (rule.nameKeywords.some((word) => text.includes(word))) specific.push(niche.slug);
      }
    }
    for (const slug of specific.length > 0 ? specific : general) result.add(slug);
  }
  return [...result];
}
