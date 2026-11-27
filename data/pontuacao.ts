/** Pesos da pontuação (0 a 100). Ajuste à vontade. */
export const SCORE_WEIGHTS = {
  /** Ponto de partida de toda empresa. */
  base: 15,
  semSite: 35,
  soRedes: 25,
  verificar: 10,
  temCelular: 25,
  variasFontes: 10,
  abertaRecentemente: 15,
  telefoneDeContador: -25,
  semTelefone: -15,
  semEndereco: -10,
};

/** Quantos anos ainda contam como "aberta recentemente". */
export const RECENT_YEARS = 2;
