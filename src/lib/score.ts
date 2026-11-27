import { RECENT_YEARS, SCORE_WEIGHTS as W } from "@data/pontuacao";
import type { BusinessData, ScorePart, SiteClass, Source } from "./business";

export interface ScoreInput
  extends Pick<BusinessData, "phones" | "openedOn" | "street" | "neighborhood" | "emailAccountant"> {
  siteClass: SiteClass;
  sources: Source[];
}

export function scoreBusiness(input: ScoreInput, now = new Date()) {
  const parts: ScorePart[] = [{ label: "Ponto de partida", points: W.base }];
  const add = (condition: boolean, label: string, points: number) => {
    if (condition && points !== 0) parts.push({ label, points });
  };

  const usable = input.phones.filter((p) => !p.accountant);
  const recentSince = new Date(now);
  recentSince.setFullYear(recentSince.getFullYear() - RECENT_YEARS);

  add(input.siteClass === "none", "Sem site", W.semSite);
  add(input.siteClass === "social", "Só redes sociais", W.soRedes);
  add(input.siteClass === "verify", "Site a verificar", W.verificar);
  add(usable.some((p) => p.isMobile), "Tem celular", W.temCelular);
  add(input.sources.length > 1, "Aparece em mais de uma fonte", W.variasFontes);
  add(
    Boolean(input.openedOn && new Date(input.openedOn) >= recentSince),
    "Aberta recentemente",
    W.abertaRecentemente,
  );
  const accountantPhone = input.phones.some((p) => p.accountant);
  // Um desconto só, mesmo com telefone e e-mail de contador.
  add(
    accountantPhone || Boolean(input.emailAccountant),
    `${accountantPhone ? "Telefone" : "E-mail"} provável de contador`,
    W.telefoneDeContador,
  );
  add(input.phones.length === 0, "Sem telefone", W.semTelefone);
  add(!input.street && !input.neighborhood, "Sem endereço", W.semEndereco);

  const total = parts.reduce((sum, part) => sum + part.points, 0);
  return { score: Math.min(100, Math.max(0, total)), parts };
}
