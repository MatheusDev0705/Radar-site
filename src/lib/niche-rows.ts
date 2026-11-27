import type { Category, CnaeRule, OsmSelector, SiteTemplate } from "@data/niches/types";

export interface NicheRow {
  slug: string;
  name: string;
  icon: string;
  category_slug: string;
  category_name: string;
  sort_order: number;
  osm_selectors: OsmSelector[];
  keep_keywords: string[];
  cnae_rules: CnaeRule[];
  message_templates: string[];
  services: string[];
  site_template: SiteTemplate;
}

/** Transforma o arquivo de dados nas linhas da tabela `niches`. */
export function toNicheRows(categories: Category[]): NicheRow[] {
  let order = 0;
  return categories.flatMap((category) =>
    category.niches.map((n) => ({
      slug: n.slug,
      name: n.name,
      icon: n.icon,
      category_slug: category.slug,
      category_name: category.name,
      sort_order: ++order,
      osm_selectors: n.osm,
      keep_keywords: n.keepKeywords ?? [],
      cnae_rules: n.cnae,
      message_templates: n.messages,
      services: n.services,
      site_template: n.siteTemplate,
    })),
  );
}
