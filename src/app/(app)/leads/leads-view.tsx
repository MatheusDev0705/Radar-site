"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { Kanban } from "@/components/crm/kanban";
import {
  LeadSummary,
  RemoveButton,
  StatusSelect,
  confirmBlock,
  confirmRemove,
} from "@/components/crm/lead-summary";
import { LEAD_STATUSES, LEAD_STATUS_LABELS, type LeadStatus } from "@/lib/business";
import { filterLeads, type Lead, type LeadFilters } from "@/lib/crm";
import { businessesToCsv, downloadCsv, type CsvContext } from "@/lib/csv";
import { removeFromCrm } from "../crm-actions";
import { setLeadStatus } from "./actions";

export function LeadsView({
  leads,
  today,
  view,
  niches,
}: {
  leads: Lead[];
  today: string;
  view: "list" | "kanban";
  niches: CsvContext["niches"];
}) {
  const [filters, setFilters] = useState<LeadFilters>({ text: "", status: "", tag: "", dueOnly: false });
  const [error, setError] = useState("");
  const [, startTransition] = useTransition();
  // A mudança aparece na hora; se o servidor recusar, volta sozinha.
  const [optimistic, change] = useOptimistic(
    leads,
    (current, next: { id: string; status: LeadStatus | null }) =>
      next.status === null
        ? current.filter((l) => l.id !== next.id)
        : current.map((l) => (l.id === next.id ? { ...l, status: next.status! } : l)),
  );

  function onMove(lead: Lead, status: LeadStatus) {
    if (status === "nao_contatar" && !confirmBlock(lead.business.name)) return;
    setError("");
    startTransition(async () => {
      change({ id: lead.id, status });
      const result = await setLeadStatus(lead.id, status);
      if (!result.ok) setError(result.message);
    });
  }

  function onRemove(lead: Lead) {
    if (!confirmRemove(lead.business.name, lead.status)) return;
    setError("");
    startTransition(async () => {
      change({ id: lead.id, status: null });
      const result = await removeFromCrm(lead.business_id);
      if (!result.ok) setError(result.message);
    });
  }

  const filtered = filterLeads(optimistic, filters, today);
  const tags = [...new Set(leads.flatMap((l) => l.tags))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const set = (change: Partial<LeadFilters>) => setFilters({ ...filters, ...change });

  function exportCsv() {
    const byId = new Map(filtered.map((l) => [l.business.id, l]));
    downloadCsv(
      `radar-leads-${today}.csv`,
      businessesToCsv(
        filtered.map((l) => ({ ...l.business, lead: { id: l.id, status: l.status } })),
        (b) => ({ ...byId.get(b.id)!.city, city: byId.get(b.id)!.city.name, niches }),
      ),
    );
  }

  if (leads.length === 0) {
    return (
      <p className="card">
        Nenhum lead ainda. Faça uma <Link href="/buscar" className="underline">busca</Link> e toque em
        “CRM” nas empresas.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="segmented flex sm:w-fit sm:rounded-full">
        {(
          [
            ["list", "Lista", "/leads"],
            ["kanban", "Colunas", "/leads?visao=colunas"],
          ] as const
        ).map(([key, label, href]) => (
          <Link
            key={key}
            href={href}
            aria-current={view === key ? "page" : undefined}
            className="segment flex-1 sm:min-w-32"
          >
            {label}
          </Link>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <input
          type="search"
          className="input"
          aria-label="Buscar lead"
          placeholder="Nome, bairro, tag ou telefone"
          value={filters.text}
          onChange={(e) => set({ text: e.target.value })}
        />
        {view === "list" && (
          <select className="input" aria-label="Filtrar por etapa" value={filters.status} onChange={(e) => set({ status: e.target.value as LeadFilters["status"] })}>
            <option value="">Todas as etapas</option>
            {LEAD_STATUSES.map((s) => (
              <option key={s} value={s}>
                {LEAD_STATUS_LABELS[s]} ({leads.filter((l) => l.status === s).length})
              </option>
            ))}
          </select>
        )}
        {tags.length > 0 && (
          <select className="input" aria-label="Filtrar por tag" value={filters.tag} onChange={(e) => set({ tag: e.target.value })}>
            <option value="">Todas as tags</option>
            {tags.map((tag) => (
              <option key={tag}>{tag}</option>
            ))}
          </select>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" className="check" checked={filters.dueOnly} onChange={(e) => set({ dueOnly: e.target.checked })} />
          Só follow-ups de hoje ou atrasados
        </label>
        <button type="button" className="btn-secondary text-sm" onClick={exportCsv}>
          <Download aria-hidden className="size-4" /> CSV ({filtered.length})
        </button>
      </div>
      {error && <p role="alert" className="font-medium text-danger">{error}</p>}

      {view === "kanban" ? (
        <Kanban leads={filtered} today={today} onMove={onMove} onRemove={onRemove} />
      ) : (
        <>
          {filtered.length === 0 && <p className="card">Nenhum lead com estes filtros.</p>}
          <ul className="grid items-start gap-3 lg:grid-cols-2">
            {filtered.map((lead) => (
              <li key={lead.id} aria-label={lead.business.name} className="card space-y-3">
                <LeadSummary lead={lead} today={today} />
                <StatusSelect lead={lead} onMove={onMove} />
                <RemoveButton name={lead.business.name} onClick={() => onRemove(lead)} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
