"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, TextArea } from "@/components/ui/field";
import { FormStatus, type FormState } from "@/components/ui/form-status";
import { centsToInput } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { DEFAULT_OVERPASS_URL, type Settings } from "@/lib/settings";
import { saveSettings } from "./actions";

export function SettingsForm({
  settings,
  googleKeyConfigured,
  googleCallsToday,
}: {
  settings: Settings;
  googleKeyConfigured: boolean;
  googleCallsToday: number;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveSettings, {});

  const field = (name: keyof Settings, initial: string | number) => ({
    name,
    error: state.errors?.[name],
    defaultValue: state.values?.[name] ?? initial,
  });
  const money = (name: keyof Settings, cents: number) => ({
    ...field(name, centsToInput(cents)),
    inputMode: "decimal" as const,
  });
  const checked = (name: "source_osm_enabled" | "source_cnpj_enabled" | "source_google_enabled") =>
    state.values ? state.values[name] === "on" : settings[name];

  return (
    // A chave recria o formulário com os valores devolvidos pela ação.
    <form key={JSON.stringify(state.values ?? settings)} action={action} className="space-y-4">
      <fieldset className="card space-y-4">
        <legend className="sr-only">Você</legend>
        <h2 className="text-lg font-bold">Você</h2>
        <Field label="Seu nome" autoComplete="name" hint="Vai nas mensagens como {meu_nome}." {...field("display_name", settings.display_name)} />
        <Field label="Seu WhatsApp" type="tel" inputMode="tel" placeholder="(21) 98765-4321" hint="Recebe os contatos do botão “Quero esse site”." {...field("whatsapp", settings.whatsapp ? formatPhone(settings.whatsapp) : "")} />
        <TextArea label="Assinatura das mensagens (opcional)" rows={2} maxLength={200} hint="Entra antes da frase final." {...field("signature", settings.signature)} />
      </fieldset>

      <fieldset className="card grid gap-4 sm:grid-cols-2">
        <legend className="sr-only">Vendas</legend>
        <h2 className="text-lg font-bold sm:col-span-2">Vendas</h2>
        <Field label="Preço de criação (R$)" {...money("default_setup_price_cents", settings.default_setup_price_cents)} />
        <Field label="Mensalidade (R$)" {...money("default_monthly_price_cents", settings.default_monthly_price_cents)} />
        <Field label="Meta do mês (R$)" {...money("monthly_goal_cents", settings.monthly_goal_cents)} />
        <Field label="Limite de mensagens por dia" type="number" inputMode="numeric" min={1} max={500} hint="Você é avisado ao passar." {...field("daily_message_limit", settings.daily_message_limit)} />
        <Field label="Alerta de resposta pendente (horas)" type="number" inputMode="numeric" min={1} max={720} hint="Tempo parado em “Respondeu” até virar alerta." {...field("response_alert_hours", settings.response_alert_hours)} />
        <Field label="Follow-up depois de (dias)" type="number" inputMode="numeric" min={4} max={7} hint="Um único lembrete após o primeiro contato sem resposta." {...field("followup_days", settings.followup_days)} />
        <p className="self-end text-sm text-muted">
          As mensagens de cada nicho são editadas em{" "}
          <Link href="/nichos" className="underline">
            Nichos
          </Link>
          .
        </p>
      </fieldset>

      <fieldset className="card space-y-4">
        <legend className="sr-only">Fontes de dados</legend>
        <h2 className="text-lg font-bold">Fontes de dados</h2>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" name="source_osm_enabled" defaultChecked={checked("source_osm_enabled")} className="size-5 accent-brand" />
          <span className="font-medium">OpenStreetMap</span>
        </label>
        <Field label="Endereço da Overpass" type="url" hint={`Padrão: ${DEFAULT_OVERPASS_URL}`} {...field("overpass_url", settings.overpass_url)} />
        <Field label="Tempo máximo de cada consulta (segundos)" type="number" inputMode="numeric" min={10} max={180} {...field("overpass_timeout_seconds", settings.overpass_timeout_seconds)} />
        <div className="space-y-1 border-t border-line pt-4">
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" name="source_cnpj_enabled" defaultChecked={checked("source_cnpj_enabled")} className="size-5 accent-brand" />
            <span className="font-medium">CNPJ da Receita Federal</span>
          </label>
          <p className="text-sm text-muted">
            Precisa da carga feita no computador: <code>npm run cnpj:carga</code>.
          </p>
        </div>
        <div className="space-y-2 border-t border-line pt-4">
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" name="source_google_enabled" defaultChecked={checked("source_google_enabled")} className="size-5 accent-brand" />
            <span className="font-medium">Google Places (conferência de uma empresa por vez)</span>
          </label>
          <p className="text-sm text-muted">
            Chave no <code>.env.local</code>: <strong>{googleKeyConfigured ? "configurada" : "não configurada"}</strong>.
            Usadas hoje: {googleCallsToday}.
          </p>
          <p className="text-sm text-muted">
            É um serviço pago: há 1.000 chamadas grátis por mês e depois cerca de US$ 35 por mil
            (preço conferido em 27/11/2026). Os resultados não são guardados.
          </p>
          <Field label="Limite de chamadas por dia" type="number" inputMode="numeric" min={0} max={10000} {...field("google_daily_limit", settings.google_daily_limit)} />
        </div>
      </fieldset>

      <FormStatus state={state} />
      <button type="submit" className="btn w-full sm:w-auto" disabled={pending}>
        {pending ? "Salvando…" : "Salvar"}
      </button>
    </form>
  );
}
