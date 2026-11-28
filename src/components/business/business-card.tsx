"use client";

import { Ban, ExternalLink, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { addToCrm, blockBusiness, setNotChain } from "@/app/(app)/crm-actions";
import { NicheIcon } from "@/components/niche-icon";
import {
  LEAD_STATUS_LABELS,
  SITE_CLASS_LABELS,
  SOURCE_LABELS,
  formatAddress,
  type Business,
  type SiteClass,
} from "@/lib/business";
import { formatDate } from "@/lib/dates";
import { searchLinks } from "@/lib/links";
import { formatPhone } from "@/lib/phone";
import { useContact } from "./contact-provider";
import { WhatsAppButton } from "./whatsapp-dialog";

const STRIPE: Record<SiteClass, string> = {
  none: "border-l-signal",
  social: "border-l-signal/50",
  verify: "border-l-brand",
  site: "border-l-line",
};

const BADGE: Record<SiteClass, string> = {
  none: "bg-signal text-on-signal",
  social: "bg-signal-soft text-ink",
  verify: "border border-signal text-ink",
  site: "bg-line text-muted",
};

function ExternalButton({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="btn-secondary !px-3 text-sm">
      {children}
      <ExternalLink aria-hidden className="size-4" />
    </a>
  );
}

export function BusinessCard({
  business: b,
  distance,
  detail = false,
  inLead = false,
  showCity = false,
  selected,
  onSelect,
  onChange,
}: {
  business: Business;
  distance?: number | null;
  /** Na tela da empresa o nome não é um link. */
  detail?: boolean;
  /** Já está na tela do lead. */
  inLead?: boolean;
  /** Para buscas em várias cidades. */
  showCity?: boolean;
  selected?: boolean;
  onSelect?: (checked: boolean) => void;
  onChange: (business: Business) => void;
}) {
  const { niches } = useContact();
  const [error, setError] = useState("");
  const [showAccountant, setShowAccountant] = useState(false);
  const niche = niches[b.niche_slug];
  const city = b.city_name ?? "";
  const links = searchLinks(b, city);
  const address = formatAddress(b);
  const mobile =
    b.phones.find((p) => p.is_mobile && !p.accountant) ??
    (showAccountant ? b.phones.find((p) => p.is_mobile) : undefined);
  const hiddenAccountant = !mobile && b.phones.some((p) => p.is_mobile && p.accountant);
  const chain = b.is_chain && !b.not_chain;

  async function act(
    run: () => Promise<{ ok: true } | { ok: false; message: string }>,
    next: Business,
  ) {
    setError("");
    const result = await run();
    if (result.ok) onChange(next);
    else setError(result.message);
  }

  if (b.blocked) {
    return (
      <article className="card">
        <h2 className="font-bold">{b.name}</h2>
        <p>Marcada como “Não quer contato”. Ela não aparece mais nas buscas.</p>
      </article>
    );
  }

  return (
    <article
      className={`card space-y-3 !border-l-4 transition-shadow duration-200 hover:shadow-lg ${STRIPE[b.site_class]} ${selected ? "ring-2 ring-brand" : ""}`}
      aria-label={b.name}
    >
      <div className="flex items-start gap-3">
        {onSelect && (
          <label className="-m-2 flex size-11 shrink-0 items-center justify-center">
            <span className="sr-only">Selecionar {b.name}</span>
            <input type="checkbox" className="size-5 accent-brand" checked={selected} onChange={(e) => onSelect(e.target.checked)} />
          </label>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold break-words">
            {detail ? b.name : <Link href={`/empresas/${b.id}`} className="underline decoration-line underline-offset-4">{b.name}</Link>}
          </h2>
          <p className="flex items-center gap-1.5 text-sm text-muted">
            {niche && <NicheIcon name={niche.icon} className="size-4 shrink-0" />}
            <span>
              {niche?.name ?? b.niche_slug}
              {b.neighborhood && `, ${b.neighborhood}`}
              {showCity && city && `, ${city}`}
              {distance != null &&
                ` (${(distance / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km)`}
            </span>
          </p>
        </div>
        <details className="relative shrink-0 text-right">
          <summary
            className="score-ring font-display flex size-12 cursor-pointer list-none flex-col items-center justify-center rounded-full text-lg font-bold leading-none"
            style={{ "--fill": b.score } as React.CSSProperties}
            title={b.score_parts.map((p) => `${p.label}: ${p.points > 0 ? "+" : ""}${p.points}`).join("\n")}
            aria-label={`Pontuação ${b.score} de 100. Ver explicação`}
          >
            {b.score}
          </summary>
          <ul className="absolute right-0 z-10 mt-1 w-64 rounded-xl border border-line bg-surface p-3 text-left text-sm shadow-lg">
            {b.score_parts.map((part) => (
              <li key={part.label} className="flex justify-between gap-3">
                <span>{part.label}</span>
                <span className="font-semibold">{part.points > 0 ? `+${part.points}` : part.points}</span>
              </li>
            ))}
          </ul>
        </details>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className={`rounded-full px-3 py-1 font-semibold ${BADGE[b.site_class]}`}>
          {SITE_CLASS_LABELS[b.site_class]}
        </span>
        {b.lead && (
          <span className="rounded-full bg-brand px-3 py-1 font-semibold text-on-brand">
            CRM: {LEAD_STATUS_LABELS[b.lead.status]}
          </span>
        )}
        {chain && <span className="rounded-full bg-line px-3 py-1 font-semibold">Rede</span>}
      </div>
      <p className="text-sm text-muted">{b.site_reason}</p>
      {chain && <p className="text-sm text-muted">{b.chain_reason}</p>}

      <dl className="space-y-1 text-sm">
        <div>
          <dt className="sr-only">Endereço</dt>
          <dd>{address || "Endereço não informado"}</dd>
        </div>
        <div>
          <dt className="sr-only">Telefone</dt>
          <dd>
            {b.phones.length === 0
              ? "Sem telefone"
              : b.phones.map((p) => (
                  <span key={p.national} className="mr-3 inline-block">
                    <a href={`tel:+55${p.national}`} className="font-semibold underline">{formatPhone(p.national)}</a>{" "}
                    <span className="text-muted">
                      {p.is_mobile ? (p.inferred ? "celular (9 acrescentado)" : "celular") : "fixo"}
                      {p.accountant && " · provável contador"}
                    </span>
                  </span>
                ))}
          </dd>
        </div>
        {b.email && (
          <div>
            <dt className="sr-only">E-mail</dt>
            <dd className="break-all">
              {b.email}
              {b.email_accountant && <span className="text-muted"> · provável contador</span>}
            </dd>
          </div>
        )}
        {b.opened_on && <div><dt className="sr-only">Abertura</dt><dd>Aberta em {formatDate(b.opened_on)}</dd></div>}
        <div className="text-muted">
          <dt className="sr-only">Fontes</dt>
          <dd>Fontes: {b.sources.map((s) => SOURCE_LABELS[s]).join(", ")}</dd>
        </div>
      </dl>

      <div className="flex flex-wrap gap-2">
        {b.lead?.id && !inLead && (
          <Link href={`/leads/${b.lead.id}`} className="btn-secondary text-sm">
            Abrir no CRM
          </Link>
        )}
        {mobile && (
          <WhatsAppButton
            business={b}
            phone={mobile}
            city={city}
            onLead={(leadId, sent) =>
              onChange({
                ...b,
                lead: {
                  id: leadId,
                  status: sent && (!b.lead || b.lead.status === "novo") ? "contatado" : (b.lead?.status ?? "novo"),
                },
              })
            }
          />
        )}
        {hiddenAccountant && (
          <button type="button" className="btn-secondary text-sm" onClick={() => setShowAccountant(true)}>
            Mostrar WhatsApp (telefone de contador)
          </button>
        )}
        {!b.lead && (
          <button
            type="button"
            className="btn-secondary text-sm"
            onClick={() => act(() => addToCrm([b.id]), { ...b, lead: { id: "", status: "novo" } })}
          >
            <Plus aria-hidden className="size-4" /> CRM
          </button>
        )}
        {chain && (
          <button type="button" className="btn-secondary text-sm" onClick={() => act(() => setNotChain(b.id, true), { ...b, not_chain: true })}>
            Não é rede
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <ExternalButton href={links.maps}>Maps</ExternalButton>
        <ExternalButton href={links.google}>Google</ExternalButton>
        <ExternalButton href={links.instagram}>Instagram</ExternalButton>
        {b.website && <ExternalButton href={b.website}>Site</ExternalButton>}
        {b.links.filter((l) => l.startsWith("http")).slice(0, 2).map((link) => (
          <ExternalButton key={link} href={link}>
            {new URL(link).hostname.replace(/^www\./, "")}
          </ExternalButton>
        ))}
      </div>

      <button
        type="button"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-danger underline"
        onClick={() => {
          if (confirm(`Marcar ${b.name} como “Não quer contato”? Isso não pode ser desfeito.`)) {
            void act(() => blockBusiness(b.id), { ...b, blocked: true });
          }
        }}
      >
        <Ban aria-hidden className="size-4" /> Não quer contato
      </button>
      {error && <p role="alert" className="font-medium text-danger">{error}</p>}
    </article>
  );
}
