import { Check, ChevronRight, Circle, Search } from "lucide-react";
import Link from "next/link";
import { ActivityChart } from "@/components/dashboard/activity-chart";
import { GoalForm } from "@/components/dashboard/goal-form";
import { GoalGauge } from "@/components/dashboard/goal-gauge";
import { LeadRadar } from "@/components/radar/lead-radar";
import { PreviewStats } from "@/components/site-editor/preview-stats";
import { CountUpBRL } from "@/components/ui/count-up";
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

/** O toque em qualquer ponto da linha abre o lead. */
const LeadLink = ({ id, name }: { id: string; name: string }) => (
  <Link href={`/leads/${id}`} className="font-semibold underline decoration-line underline-offset-4 after:absolute after:inset-0">
    {name}
  </Link>
);

/** Linha de um assunto pendente, com o sinal âmbar. */
function Waiting({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <li className="group relative flex items-center gap-3 rounded-2xl bg-paper px-4 py-3 transition-colors hover:bg-signal-soft">
      <span aria-hidden className="beacon mt-2 self-start" />
      <div className="min-w-0 flex-1">{children}</div>
      {action ?? (
        <ChevronRight aria-hidden className="size-5 shrink-0 text-muted transition-transform group-hover:translate-x-1" />
      )}
    </li>
  );
}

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
      <div className="chart-panel grid items-center gap-8 overflow-hidden rounded-[2rem] p-6 text-scope-text sm:p-10 md:grid-cols-[1fr_20rem]">
        <div className="space-y-5">
          <h1 className="text-5xl leading-[0.95] font-bold sm:text-7xl">Olá{settings.display_name ? `, ${settings.display_name}` : ""}!</h1>
          <p className="max-w-md text-lg opacity-90">
            {pending.total > 0
              ? `${pending.total} ${pending.total === 1 ? "assunto espera" : "assuntos esperam"} sua resposta.`
              : "Nada pendente. Bom momento para procurar empresas novas."}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/buscar" className="group inline-flex min-h-13 items-center gap-2 rounded-full bg-signal px-7 font-bold text-on-signal shadow-[0_14px_34px_-14px_var(--color-signal)] transition hover:-translate-y-0.5 active:scale-95">
              <Search aria-hidden className="size-5 transition-transform duration-300 group-hover:scale-125 group-hover:-rotate-12" /> Buscar empresas
            </Link>
            <Link href="/empresas/nova" className="inline-flex min-h-13 items-center rounded-full border border-scope-line bg-white/5 px-6 font-semibold transition hover:bg-white/15 active:scale-95">
              Adicionar empresa
            </Link>
          </div>
        </div>
        <LeadRadar blips={radarBlips(data, reasons)} />
      </div>

      {setup.some((s) => !s.done) && <Setup steps={setup} />}

      <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-[1.35fr_1fr]">
        <section className={`card space-y-2 ${pending.total > 0 ? "!border-signal" : ""}`} aria-labelledby="esperando">
          <h2 id="esperando" className="text-xl font-bold">
            Esperando sua resposta ({pending.total})
          </h2>
          {pending.total === 0 && <p className="text-muted">Nada pendente agora.</p>}
          <ul className="space-y-2">
            {pending.clicks.map(({ event, lead }) => (
              <Waiting
                key={`c${event.id}`}
                action={
                  <form action={markClicksSeen.bind(null, [event.id])} className="relative z-10">
                    <button type="submit" className="btn-secondary text-sm">Já vi</button>
                  </form>
                }
              >
                <p className="font-bold text-brand">Clicou em “Quero esse site”</p>
                <p><LeadLink id={lead.id} name={lead.name} /></p>
                <p className="text-sm text-muted">{formatDateTime(event.created_at)}</p>
              </Waiting>
            ))}
            {pending.replies.map(({ lead, since }) => (
              <Waiting key={`r${lead.id}`}>
                <p className="font-bold">Respondeu e está parado</p>
                <p><LeadLink id={lead.id} name={lead.name} /></p>
                <p className="text-sm text-muted">Sem ação sua desde {formatDateTime(since)}.</p>
              </Waiting>
            ))}
            {pending.followups.map((lead) => (
              <Waiting key={`f${lead.id}`}>
                <p className="font-bold">
                  Follow-up {lead.next_action_on! < today ? `atrasado desde ${formatDate(lead.next_action_on!)}` : "para hoje"}
                </p>
                <p><LeadLink id={lead.id} name={lead.name} /></p>
                {lead.next_action && <p className="text-sm text-muted">{lead.next_action}</p>}
              </Waiting>
            ))}
          </ul>
        </section>

        <section className="card space-y-4" aria-labelledby="faturamento">
          <h2 id="faturamento" className="text-xl font-bold">Faturamento do mês</h2>
          {settings.monthly_goal_cents > 0 && <GoalGauge percent={percent} />}
          <p className={`font-display text-5xl font-bold tabular-nums ${settings.monthly_goal_cents > 0 ? "text-center" : ""}`}>
            <CountUpBRL cents={revenue.total} />
          </p>
          {settings.monthly_goal_cents > 0 ? (
            <p className="-mt-2 text-center text-sm">
              <strong>{percent}%</strong> da meta de {formatBRL(settings.monthly_goal_cents)}
            </p>
          ) : (
            <p className="text-muted">Defina uma meta para acompanhar o progresso.</p>
          )}
          <dl className="divide-y divide-line border-y border-line">
            <div className="flex items-baseline justify-between gap-3 py-3">
              <dt className="text-sm text-muted">Criações fechadas no mês ({revenue.setupCount})</dt>
              <dd className="font-display text-xl font-bold tabular-nums">{formatBRL(revenue.setup)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 py-3">
              <dt className="text-sm text-muted">Mensalidades ativas ({revenue.monthlyCount})</dt>
              <dd className="font-display text-xl font-bold tabular-nums">{formatBRL(revenue.monthly)}</dd>
            </div>
          </dl>
          <GoalForm goal={settings.monthly_goal_cents} />
        </section>
      </div>

      <nav aria-label="Período do funil e das prévias" className="segmented grid grid-cols-3 sm:mx-auto sm:flex sm:w-fit sm:rounded-full">
        {Object.entries(PERIODS).map(([value, label]) => (
          <Link
            key={value}
            href={`/?periodo=${value}`}
            scroll={false}
            aria-current={value === key ? "page" : undefined}
            className="segment !px-2 sm:!px-4"
          >
            {label}
          </Link>
        ))}
      </nav>

      <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-[1.35fr_1fr]">
        <section className="card space-y-4" aria-labelledby="funil">
          <h2 id="funil" className="text-xl font-bold">Funil</h2>
          <p className="text-sm text-muted">
            {steps.total} {steps.total === 1 ? "lead adicionado" : "leads adicionados"} no período. A barra
            mostra quantos chegaram a cada etapa.
          </p>
          <ol className="space-y-3 sm:space-y-4">
            {steps.steps.map((step, index) => (
              <li key={step.status} className="space-y-1.5 text-center sm:grid sm:grid-cols-[7.5rem_1fr] sm:items-center sm:gap-x-3 sm:gap-y-1 sm:space-y-0">
                <p className="font-semibold sm:text-left">{LEAD_STATUS_LABELS[step.status]}</p>
                <div aria-hidden className="flex h-4 justify-center rounded-full bg-paper sm:h-6">
                  <div
                    className="funnel-bar h-full rounded-full bg-chart"
                    style={{
                      width: `${steps.total ? (step.reached / steps.total) * 100 : 0}%`,
                      animationDelay: `${index * 0.08}s`,
                    }}
                  />
                </div>
                <p className="text-sm text-muted sm:col-start-2">
                  <strong className="text-ink">{step.reached}</strong> {step.reached === 1 ? "chegou" : "chegaram"} · {step.now} agora
                  {step.rate !== null && ` · ${step.rate}% da anterior`}
                </p>
              </li>
            ))}
          </ol>
          <p className="border-t border-line pt-3 text-sm text-muted">
            Perdidos: {steps.lost} · Não querem contato: {steps.blocked}
          </p>
        </section>

        <section className="card space-y-3" aria-labelledby="previas">
          <h2 id="previas" className="text-xl font-bold">Prévias no período</h2>
          <PreviewStats stats={previewTotals(data.preview, period)} />
        </section>
      </div>

      <section className="card space-y-3" aria-labelledby="atividade">
        <h2 id="atividade" className="text-xl font-bold">Atividade dos últimos 7 dias</h2>
        <ActivityChart days={weeklyActivity(data, today)} />
      </section>
    </>
  );
}
