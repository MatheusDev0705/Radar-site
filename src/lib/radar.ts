import type { DashData, DashLead } from "./dashboard";

export interface Blip {
  id: string;
  name: string;
  /** Precisa de você agora. */
  hot: boolean;
  reason: string;
  /** Posição na tela do radar, em porcentagem. */
  x: number;
  y: number;
  /** Graus a partir do topo, no sentido horário. */
  angle: number;
}

const GOLDEN_ANGLE = 137.508;
export const MAX_BLIPS = 14;

function seed(id: string) {
  let value = 0;
  for (const char of id) value = (value * 31 + char.charCodeAt(0)) >>> 0;
  return value;
}

/**
 * Pontos do radar: quem espera por você primeiro, depois os leads em andamento.
 * O ângulo segue a razão áurea para os pontos não se amontoarem.
 */
export function radarBlips(data: DashData, waiting: Map<string, string>): Blip[] {
  const open = (l: DashLead) => !["fechado", "perdido", "nao_contatar"].includes(l.status);
  const hot = data.leads.filter((l) => waiting.has(l.id));
  const rest = data.leads.filter((l) => !waiting.has(l.id) && open(l));

  return [...hot, ...rest].slice(0, MAX_BLIPS).map((lead, index) => {
    const isHot = waiting.has(lead.id);
    const angle = (index * GOLDEN_ANGLE + 20) % 360;
    // Quem espera por você fica mais perto do centro.
    const radius = (isHot ? 16 : 28) + (seed(lead.id) % (isHot ? 14 : 15));
    const radians = (angle * Math.PI) / 180;
    return {
      id: lead.id,
      name: lead.name,
      hot: isHot,
      reason: waiting.get(lead.id) ?? "Em andamento",
      x: Number((50 + radius * Math.sin(radians)).toFixed(2)),
      y: Number((50 - radius * Math.cos(radians)).toFixed(2)),
      angle,
    };
  });
}
