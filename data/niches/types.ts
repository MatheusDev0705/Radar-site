export const SITE_TEMPLATES = [
  "oficina",
  "saude",
  "beleza",
  "barbearia",
  "restaurante",
  "pet",
  "servicos-casa",
  "profissional-liberal",
  "loja",
  "educacao-academia",
] as const;

export type SiteTemplate = (typeof SITE_TEMPLATES)[number];

/**
 * Um jeito de achar o nicho no OpenStreetMap.
 * - Todas as `tags` precisam bater. O valor "*" aceita qualquer valor.
 * - Se houver `nameKeywords`, o nome também precisa conter uma delas.
 *   Escreva em minúsculas e sem acento.
 * Os seletores de um nicho são alternativas (basta um bater).
 */
export interface OsmSelector {
  tags: Record<string, string>;
  nameKeywords?: string[];
}

/**
 * Subclasse CNAE (7 dígitos, sem pontuação).
 * Quando dois nichos usam o mesmo código, quem tem `nameKeywords` vence;
 * o nicho sem palavras-chave fica com o restante.
 */
export interface CnaeRule {
  code: string;
  nameKeywords?: string[];
}

export interface Niche {
  slug: string;
  name: string;
  /** Nome de um ícone do lucide-react (registrado em src/components/niche-icon.tsx). */
  icon: string;
  osm: OsmSelector[];
  /**
   * Para nichos genéricos: mesmo quando um nicho mais específico reconhece a
   * empresa, ela continua aqui se o nome tiver uma destas palavras.
   */
  keepKeywords?: string[];
  cnae: CnaeRule[];
  /** Observação exibida no relatório de revisão do CNAE. */
  cnaeNote?: string;
  messages: [string, string, string];
  services: string[];
  siteTemplate: SiteTemplate;
}

export interface Category {
  slug: string;
  name: string;
  niches: Niche[];
}
