import { Check, Circle, Search } from "lucide-react";
import Link from "next/link";
import { ActivityChart } from "@/components/dashboard/activity-chart";
import { GoalForm } from "@/components/dashboard/goal-form";
import { LeadRadar } from "@/components/radar/lead-radar";
import { PreviewStats } from "@/components/site-editor/preview-stats";
import { LEAD_STATUS_LABELS } from "@/lib/business";
import {
  PERIODS,
  funnel,
  goalPercent,
  monthRevenue,
  periodRange,
  previewTotals,
  waiting,
  weeklyActivity,
  type DashData,
  type PeriodKey,
} from "@/lib/dashboard";
import { formatDate, formatDateTime, localDay } from "@/lib/dates";
import { formatBRL } from "@/lib/money";
import { radarBlips } from "@/lib/radar";
import { requireUser } from "@/server/auth";
import { getSettings, unwrap } from "@/server/data";
import { markClicksSeen } from "./dashboard-actions";

function Setup({ steps }: { steps: { done: boolean; title: string; detail: string; href?: string }[] }) {
  return (
    <section className="card space-y-2" aria-labelledby="preparo">
      <h2 id="preparo" className="text-lg font-bold">Preparação</h2>
      <ul className="divide-y divide-line">
        {steps.map((step) => (
          <li key={step.title} className="flex items-start gap-3 py-3">
            {step.done ? (
              <Check aria-label="Pronto" className="mt-0.5 size-5 shrink-0 text-brand" />
            ) : (
              <Circle aria-label="Pendente" className="mt-0.5 size-5 shrink-0 text-signal" />
            )}
            <div>
              {step.href ? (
                <Link href={step.href} className="font-semibold underline">{step.title}</Link>
              ) : (
                <p className="font-semibold">{step.title}</p>
              )}
              <p className="text-sm text-muted">{step.detail}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

const LeadLink = ({ id, name }: { id: string; name: string }) => (
  <Link href={`/leads/${id}`} className="font-semibold underline decoration-line underline-offset-4">
    {name}
  </Link>
);

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const { periodo } = await searchParams;
  const key: PeriodKey = typeof periodo === "string" && Object.hasOwn(PERIODS, periodo) ? (periodo as PeriodKey) : "mes";
  const { supabase } = await requireUser();
  const count = async (table: "municipalities" | "niches") => {
    const result = await supabase.from(table).select("*", { count: "exact", head: true });
    unwrap(result);
    return result.count ?? 0;
  };
  const [settings, cities, niches, dashboard] = await Promise.all([
    getSettings(),
    count("municipalities"),
    count("niches"),
    supabase.rpc("dashboard_data"),
  ]);
  const data = unwrap(dashboard) as DashData;

  const now = new Date();
  const today = localDay(now);
  const period = periodRange(key, today);
  const pending = waiting(data, settings.response_alert_hours, now);
  const revenue = monthRevenue(data.leads, today);
  const percent = goalPercent(revenue.total, settings.monthly_goal_cents);
  const steps = funnel(data, period);
  // O motivo mais urgente de cada lead que espera por você.
  const reasons = new Map<string, string>([
    ...pending.followups.map((l) => [l.id, "Follow-up para fazer"] as const),
    ...pending.replies.map((r) => [r.lead.id, "Respondeu e está parado"] as const),
    ...pending.clicks.map((c) => [c.lead.id, "Clicou em “Quero esse site”"] as const),
  ]);

  const setup = [
    { done: Boolean(settings.display_name && settings.whatsapp), title: "Seu nome e WhatsApp", detail: "Entram nas mensagens e nas prévias.", href: "/configuracoes" },
    { done: cities > 0, title: cities > 0 ? "Municípios carregados" : "Carregar os municípios", detail: cities > 0 ? "Fonte: IBGE." : "Rode no computador: npm run carga:ibge" },
    { done: niches > 0, title: niches > 0 ? "Catálogo de nichos pronto" : "Carregar o catálogo de nichos", detail: niches > 0 ? `${niches} nichos.` : "Rode no computador: npm run carga:nichos" },
  ];

  return (
    <>
      <div className="grid items-center gap-6 overflow-hidden rounded-3xl bg-scope p-5 text-scope-text sm:p-8 md:grid-cols-[1fr_18rem]">
        <div className="space-y-5">
          <h1 className="text-3xl font-bold sm:text-5xl">Olá{settings.display_name ? `, ${settings.display_name}` : ""}!</h1>
          <p className="max-w-md text-lg opacity-90">
            {pending.total > 0
              ? `${pending.total} ${pending.total === 1 ? "assunto espera" : "assuntos esperam"} sua resposta.`
              : "Nada pendente. Bom momento para procurar empresas novas."}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/buscar" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-signal px-6 font-bold text-on-signal transition hover:-translate-y-0.5 hover:shadow-lg active:scale-95">
              <Search aria-hidden className="size-5" /> Buscar empresas
            </Link>
            <Link href="/empresas/nova" className="inline-flex min-h-12 items-center rounded-xl border border-scope-line px-5 font-semibold transition hover:bg-white/10 active:scale-95">
              Adicionar empresa
            </Link>
          </div>
        </div>
        <LeadRadar blips={radarBlips(data, reasons)} />
      </div>

      {setup.some((s) => !s.done) && <Setup steps={setup} />}

      <section className="card space-y-3 !border-signal" aria-labelledby="esperando">
        <h2 id="esperando" className="text-lg font-bold">
          Esperando sua resposta ({pending.total})
        </h2>
        {pending.total === 0 && <p className="text-muted">Nada pendente agora.</p>}
        <ul className="divide-y divide-line">
          {pending.clicks.map(({ event, lead }) => (
            <li key={`c${event.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div>
                <p className="font-bold text-brand">Clicou em “Quero esse site”</p>
                <p><LeadLink id={lead.id} name={lead.name} /></p>
                <p className="text-sm text-muted">{formatDateTime(event.created_at)}</p>
              </div>
              <form action={markClicksSeen.bind(null, [event.id])}>
                <button type="submit" className="btn-secondary text-sm">Já vi</button>
              </form>
            </li>
          ))}
          {pending.replies.map(({ lead, since }) => (
            <li key={`r${lead.id}`} className="py-3">
              <p className="font-bold">Respondeu e está parado</p>
              <p><LeadLink id={lead.id} name={lead.name} /></p>
              <p className="text-sm text-muted">Sem ação sua desde {formatDateTime(since)}.</p>
            </li>
          ))}
          {pending.followups.map((lead) => (
            <li key={`f${lead.id}`} className="py-3">
              <p className="font-bold">
                Follow-up {lead.next_action_on! < today ? `atrasado desde ${formatDate(lead.next_action_on!)}` : "para hoje"}
              </p>
              <p><LeadLink id={lead.id} name={lead.name} /></p>
              {lead.next_action && <p className="text-sm text-muted">{lead.next_action}</p>}
            </li>
          ))}
        </ul>
      </section>

      <section className="card space-y-3" aria-labelledby="faturamento">
        <h2 id="faturamento" className="text-lg font-bold">Faturamento do mês</h2>
        <p className="font-display text-4xl font-bold">{formatBRL(revenue.total)}</p>
        <dl className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-xl bg-paper p-3">
            <dt className="text-sm text-muted">Criações fechadas no mês ({revenue.setupCount})</dt>
            <dd className="text-xl font-bold">{formatBRL(revenue.setup)}</dd>
          </div>
          <div className="rounded-xl bg-paper p-3">
            <dt className="text-sm text-muted">Mensalidades ativas ({revenue.monthlyCount})</dt>
            <dd className="text-xl font-bold">{formatBRL(revenue.monthly)}</dd>
          </div>
        </dl>
        {settings.monthly_goal_cents > 0 ? (
          <div className="space-y-1">
            <div
              role="progressbar"
              aria-label="Meta do mês"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.min(percent, 100)}
              className="h-4 overflow-hidden rounded-full bg-brand-soft"
            >
              <div className="grow-bar h-full rounded-full bg-brand" style={{ width: `${Math.min(percent, 100)}%` }} />
            </div>
            <p className="text-sm">
              <strong>{percent}%</strong> da meta de {formatBRL(settings.monthly_goal_cents)}
            </p>
          </div>
        ) : (
          <p className="text-muted">Defina uma meta para acompanhar o progresso.</p>
        )}
        <GoalForm goal={settings.monthly_goal_cents} />
      </section>

      <nav aria-label="Período do funil e das prévias" className="flex gap-2 overflow-x-auto pb-1">
        {Object.entries(PERIODS).map(([value, label]) => (
          <Link
            key={value}
            href={`/?periodo=${value}`}
            scroll={false}
            aria-current={value === key ? "page" : undefined}
            className={`shrink-0 text-sm ${value === key ? "btn" : "btn-secondary"}`}
          >
            {label}
          </Link>
        ))}
      </nav>

      <section className="card space-y-3" aria-labelledby="funil">
        <h2 id="funil" className="text-lg font-bold">Funil</h2>
        <p className="text-sm text-muted">
          {steps.total} {steps.total === 1 ? "lead adicionado" : "leads adicionados"} no período. A barra
          mostra quantos chegaram a cada etapa.
        </p>
        <ol className="space-y-3">
          {steps.steps.map((step) => (
            <li key={step.status} className="space-y-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-semibold">{LEAD_STATUS_LABELS[step.status]}</span>
                <span className="text-sm">
                  <strong>{step.reached}</strong> {step.reached === 1 ? "chegou" : "chegaram"} · {step.now} agora
                  {step.rate !== null && ` · ${step.rate}% da anterior`}
                </span>
              </div>
              <div aria-hidden className="h-3 overflow-hidden rounded bg-paper">
                <div className="grow-bar h-full rounded bg-chart" style={{ width: `${steps.total ? (step.reached / steps.total) * 100 : 0}%` }} />
              </div>
            </li>
          ))}
        </ol>
        <p className="text-sm text-muted">
          Perdidos: {steps.lost} · Não querem contato: {steps.blocked}
        </p>
      </section>

      <section className="card space-y-3" aria-labelledby="previas">
        <h2 id="previas" className="text-lg font-bold">Prévias no período</h2>
        <PreviewStats stats={previewTotals(data.preview, period)} />
      </section>

      <section className="card space-y-3" aria-labelledby="atividade">
        <h2 id="atividade" className="text-lg font-bold">Atividade dos últimos 7 dias</h2>
        <ActivityChart days={weeklyActivity(data, today)} />
      </section>
    </>
  );
}
