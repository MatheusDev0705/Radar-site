import Link from "next/link";
import { LEAD_STATUSES, LEAD_STATUS_LABELS, type LeadStatus } from "@/lib/business";
import { describeFollowup, type Lead } from "@/lib/crm";
import { formatBRL } from "@/lib/money";

export function LeadSummary({ lead, today }: { lead: Lead; today: string }) {
  const followup = describeFollowup(lead, today);
  const due = followup?.state === "overdue" || followup?.state === "today";
  return (
    <div className="space-y-1">
      <h3 className="font-bold break-words">
        <Link href={`/leads/${lead.id}`} className="underline decoration-line underline-offset-4">
          {lead.business.name}
        </Link>
      </h3>
      <p className="text-sm text-muted">
        {[lead.business.neighborhood, lead.city.name].filter(Boolean).join(" · ")}
      </p>
      {(lead.setup_price_cents > 0 || lead.monthly_price_cents > 0) && (
        <p className="text-sm">
          {formatBRL(lead.setup_price_cents)} + {formatBRL(lead.monthly_price_cents)}/mês
        </p>
      )}
      {followup && (
        <p className={`rounded-lg px-2 py-1 text-sm ${due ? "bg-signal-soft font-semibold" : "text-muted"}`}>
          {followup.text}
        </p>
      )}
      {lead.tags.length > 0 && (
        <p className="flex flex-wrap gap-1">
          {lead.tags.map((tag) => (
            <span key={tag} className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold">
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

export const confirmBlock = (name: string) =>
  confirm(`Marcar ${name} como “Não quer contato”? Isso não pode ser desfeito.`);
