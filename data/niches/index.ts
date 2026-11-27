import { alimentacao } from "./alimentacao";
import { automotivo } from "./automotivo";
import { beleza } from "./beleza";
import { casa } from "./casa";
import { comercio } from "./comercio";
import { educacao } from "./educacao";
import { pets } from "./pets";
import { profissionais } from "./profissionais";
import { saude } from "./saude";
import type { Category } from "./types";

export const CATEGORIES: Category[] = [
  automotivo,
  beleza,
  saude,
  pets,
  alimentacao,
  casa,
  profissionais,
  educacao,
  comercio,
];

export * from "./types";
export { OPT_OUT } from "./helpers";
