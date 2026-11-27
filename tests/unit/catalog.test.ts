import { describe, expect, it } from "vitest";
import cnaeSubclasses from "@data/cnae-subclasses.json";
import { CATEGORIES, SITE_TEMPLATES } from "@data/niches";
import { NICHE_ICONS } from "@/components/niche-icon";
import { normalizeText } from "@/lib/text";

const niches = CATEGORIES.flatMap((c) => c.niches);

describe("catálogo de nichos", () => {
  it("tem 59 nichos em 9 categorias", () => {
    expect(CATEGORIES.map((c) => c.niches.length)).toEqual([8, 7, 8, 4, 8, 8, 6, 5, 5]);
    expect(niches).toHaveLength(59);
    expect(new Set(niches.map((n) => n.slug)).size).toBe(59);
  });

  it("cada nicho está completo", () => {
    for (const n of niches) {
      expect(n.osm.length, n.slug).toBeGreaterThan(0);
      expect(n.cnae.length, n.slug).toBeGreaterThan(0);
      expect(n.services.length, n.slug).toBeGreaterThan(2);
      expect(NICHE_ICONS, n.slug).toHaveProperty(n.icon);
      expect(SITE_TEMPLATES).toContain(n.siteTemplate);
    }
    expect(new Set(niches.map((n) => n.siteTemplate)).size).toBe(10);
  });

  it("usa só códigos CNAE conferidos na tabela oficial", () => {
    for (const rule of niches.flatMap((n) => n.cnae)) {
      expect(rule.code).toMatch(/^\d{7}$/);
      expect(cnaeSubclasses).toHaveProperty(rule.code);
    }
  });

  it("no máximo um nicho fica com o restante de cada CNAE", () => {
    const owners = new Map<string, string[]>();
    for (const n of niches) {
      for (const rule of n.cnae.filter((r) => !r.nameKeywords)) {
        owners.set(rule.code, [...(owners.get(rule.code) ?? []), n.slug]);
      }
    }
    expect([...owners].filter(([, slugs]) => slugs.length > 1)).toEqual([]);
  });

  it("as palavras-chave estão em minúsculas e sem acento", () => {
    const words = niches.flatMap((n) => [...n.osm, ...n.cnae].flatMap((r) => r.nameKeywords ?? []));
    for (const word of words) expect(word).toBe(normalizeText(word));
  });
});
