import { UserMinus } from "lucide-react";
import Link from "next/link";
import { LEAD_STATUSES, LEAD_STATUS_LABELS, type LeadStatus } from "@/lib/business";
import { describeFollowup, type Lead } from "@/lib/crm";
import { formatBRL } from "@/lib/money";
import { StageTrack } from "./stage-track";

export function LeadSummary({ lead, today }: { lead: Lead; today: string }) {
  const followup = describeFollowup(lead, today);
  const due = followup?.state === "overdue" || followup?.state === "today";
  return (
    <div className="space-y-2">
      <div>
        <h3 className="text-lg font-bold break-words">
          <Link href={`/leads/${lead.id}`} className="underline decoration-line underline-offset-4 hover:decoration-signal">
            {lead.business.name}
          </Link>
        </h3>
        <p className="text-sm text-muted">
          {[lead.business.neighborhood, lead.city.name].filter(Boolean).join(" · ")}
        </p>
      </div>
      <StageTrack status={lead.status} />
      {(lead.setup_price_cents > 0 || lead.monthly_price_cents > 0) && (
        <p className="text-sm tabular-nums">
          {formatBRL(lead.setup_price_cents)} + {formatBRL(lead.monthly_price_cents)}/mês
        </p>
      )}
      {followup && (
        <p className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm ${due ? "bg-signal-soft font-semibold" : "text-muted"}`}>
          {due && <span aria-hidden className="beacon" />}
          {followup.text}
        </p>
      )}
      {lead.tags.length > 0 && (
        <p className="flex flex-wrap gap-1">
          {lead.tags.map((tag) => (
            <span key={tag} className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold">
              {tag}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

/** Mudança de etapa sem precisar arrastar. */
export function StatusSelect({
  lead,
  onMove,
}: {
  lead: Lead;
  onMove: (lead: Lead, status: LeadStatus) => void;
}) {
  return (
    <select
      className="input text-sm"
      aria-label={`Etapa de ${lead.business.name}`}
      value={lead.status}
      disabled={lead.status === "nao_contatar"}
      onChange={(e) => onMove(lead, e.target.value as LeadStatus)}
    >
      {LEAD_STATUSES.map((status) => (
        <option key={status} value={status}>
          {LEAD_STATUS_LABELS[status]}
        </option>
      ))}
    </select>
  );
}

/** Pede confirmação dizendo o que será perdido. */
export function confirmRemove(name: string, status: LeadStatus) {
  const extra = [
    status === "fechado" && "O valor desta venda sai do faturamento.",
    status === "nao_contatar"
      ? "Ela continua bloqueada e não volta a aparecer nas buscas."
      : "A empresa continua podendo aparecer nas buscas.",
  ].filter(Boolean);
  return confirm(
    `Tirar ${name} do CRM? As notas, o histórico, o site criado e o link de prévia deste lead serão apagados. ${extra.join(" ")}`,
  );
}

export function RemoveButton({
  name,
  onClick,
  disabled,
}: {
  name: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-1 text-sm font-medium text-muted transition-colors hover:text-danger disabled:opacity-60"
      aria-label={`Tirar do CRM: ${name}`}
      disabled={disabled}
      onClick={onClick}
    >
      <UserMinus aria-hidden className="size-4" /> Tirar do CRM
    </button>
  );
}

export const confirmBlock = (name: string) =>
  confirm(`Marcar ${name} como “Não quer contato”? Isso não pode ser desfeito.`);
