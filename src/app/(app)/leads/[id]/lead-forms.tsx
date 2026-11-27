"use client";

import { useActionState, useState, useTransition } from "react";
import { confirmBlock } from "@/components/crm/lead-summary";
import { Field, TextArea } from "@/components/ui/field";
import { FormStatus, type FormState } from "@/components/ui/form-status";
import { LEAD_STATUSES, LEAD_STATUS_LABELS } from "@/lib/business";
import type { Lead } from "@/lib/crm";
import { centsToInput } from "@/lib/money";
import { addNote, deleteBusinessData, removeLead, saveLead, setLeadStatus } from "../actions";

export function StageControl({ lead }: { lead: Lead }) {
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <div className="space-y-1">
      <label htmlFor="stage" className="block font-medium">
        Etapa
      </label>
      <select
        id="stage"
        className="input"
        value={lead.status}
        disabled={pending || lead.status === "nao_contatar"}
        onChange={(e) => {
          const status = e.target.value;
          if (status === "nao_contatar" && !confirmBlock(lead.business.name)) return;
          startTransition(async () => {
            const result = await setLeadStatus(lead.id, status);
            setError(result.ok ? "" : result.message);
          });
        }}
      >
        {LEAD_STATUSES.map((s) => (
          <option key={s} value={s}>
            {LEAD_STATUS_LABELS[s]}
          </option>
        ))}
      </select>
      {error && <p role="alert" className="text-danger">{error}</p>}
    </div>
  );
}

export function LeadForm({ lead }: { lead: Lead }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveLead.bind(null, lead.id), {});
  const field = (name: string, initial: string) => ({
    name,
    error: state.errors?.[name],
    defaultValue: state.values?.[name] ?? initial,
  });
  const key = JSON.stringify([
    state.values, lead.setup_price_cents, lead.monthly_price_cents,
    lead.next_action, lead.next_action_on, lead.tags,
  ]);

  return (
    <form key={key} action={action} className="card space-y-4">
      <h2 className="text-lg font-bold">Negócio</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Valor da criação (R$)" inputMode="decimal" {...field("setup_price_cents", centsToInput(lead.setup_price_cents))} />
        <Field label="Mensalidade (R$)" inputMode="decimal" {...field("monthly_price_cents", centsToInput(lead.monthly_price_cents))} />
        <Field label="Próxima ação" maxLength={200} placeholder="Ex.: ligar para combinar" {...field("next_action", lead.next_action ?? "")} />
        <Field label="Data da próxima ação" type="date" {...field("next_action_on", lead.next_action_on ?? "")} />
      </div>
      <Field label="Tags (separadas por vírgula)" {...field("tags", lead.tags.join(", "))} />
      <FormStatus state={state} />
      <button type="submit" className="btn w-full sm:w-auto" disabled={pending}>
        {pending ? "Salvando…" : "Salvar lead"}
      </button>
    </form>
  );
}

export function NoteForm({ leadId }: { leadId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addNote.bind(null, leadId), {});
  return (
    <form action={action} className="space-y-2">
      <TextArea label="Nova nota" name="note" rows={3} maxLength={4000} required defaultValue={state.values?.note} />
      <FormStatus state={state} />
      <button type="submit" className="btn-secondary" disabled={pending}>
        Adicionar nota
      </button>
    </form>
  );
}

export function DangerZone({ lead }: { lead: Lead }) {
  const [pending, startTransition] = useTransition();
  return (
    <details className="card">
      <summary className="cursor-pointer font-bold">Remover ou apagar</summary>
      <div className="mt-3 space-y-4">
        <div className="space-y-1">
          <button
            type="button"
            className="btn-secondary"
            disabled={pending}
            onClick={() => {
              if (confirm("Remover do CRM? As notas e o histórico deste lead serão apagados.")) {
                startTransition(() => removeLead(lead.id));
              }
            }}
          >
            Remover do CRM
          </button>
          <p className="text-sm text-muted">A empresa continua podendo aparecer nas buscas.</p>
        </div>
        <div className="space-y-1">
          <button
            type="button"
            className="btn-secondary !text-danger"
            disabled={pending}
            onClick={() => {
              if (confirm(`Apagar todos os dados de ${lead.business.name}? Ela não aparecerá nunca mais.`)) {
                startTransition(() => deleteBusinessData(lead.business_id));
              }
            }}
          >
            Apagar dados da empresa
          </button>
          <p className="text-sm text-muted">
            Use quando a empresa pedir. Fica guardado só um código embaralhado do telefone, para ela
            continuar bloqueada.
          </p>
        </div>
      </div>
    </details>
  );
}
