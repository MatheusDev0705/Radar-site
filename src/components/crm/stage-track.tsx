import type { LeadStatus } from "@/lib/business";
import { FUNNEL } from "@/lib/dashboard";

/** Quanto o lead andou no funil. A etapa em texto está sempre ao lado. */
export function StageTrack({ status }: { status: LeadStatus }) {
  const reached = FUNNEL.indexOf(status as (typeof FUNNEL)[number]);
  const closed = status === "fechado";
  return (
    <div aria-hidden className="flex gap-1">
      {FUNNEL.map((stage, i) => (
        <span key={stage} className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
          {i <= reached && (
            <span
              // A chave faz o trecho se preencher de novo quando a etapa muda.
              key={status}
              className={`grow-bar block h-full ${i === reached && !closed ? "bg-signal" : "bg-chart"}`}
              style={{ animationDelay: `${i * 0.07}s` }}
            />
          )}
        </span>
      ))}
    </div>
  );
}
