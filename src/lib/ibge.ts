import { z } from "./zod";
import { normalizeText } from "./text";

export const IBGE_MUNICIPALITIES_URL =
  "https://servicodados.ibge.gov.br/api/v1/localidades/municipios";

const uf = z.object({
  sigla: z.string().length(2),
  regiao: z.object({ nome: z.string() }),
});

const municipality = z.object({
  id: z.number().int(),
  nome: z.string().min(1),
  // Usamos a região imediata: há município com "microrregiao" nula.
  "regiao-imediata": z.object({
    "regiao-intermediaria": z.object({ UF: uf }),
  }),
});

export interface MunicipalityRow {
  ibge_code: number;
  name: string;
  search_name: string;
  uf: string;
  region: string;
}

export function parseMunicipalities(json: unknown): MunicipalityRow[] {
  return z
    .array(municipality)
    .parse(json)
    .map((item) => {
      const state = item["regiao-imediata"]["regiao-intermediaria"].UF;
      return {
        ibge_code: item.id,
        name: item.nome,
        search_name: normalizeText(item.nome),
        uf: state.sigla,
        region: state.regiao.nome,
      };
    });
}
