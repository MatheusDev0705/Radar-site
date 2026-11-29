import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Stats } from "@/components/site-editor/preview-stats";
import { BusinessView } from "@/app/(app)/empresas/[id]/business-view";
import { GoogleCheck } from "@/components/business/google-check";
import { LocateBusiness } from "@/components/business/locate-business";
import { NoSiteNotice, OsmCredit } from "@/components/results/notice";
import { describeEvent, describeFollowup, type LeadDetail } from "@/lib/crm";
import { formatDateTime, localDay } from "@/lib/dates";
import { requireUser } from "@/server/auth";
import { googleAvailable, listNiches, unwrap } from "@/server/data";
import { getContactContext } from "@/server/messaging";
import { completeAction } from "../actions";
import { DangerZone, LeadForm, NoteForm, StageControl } from "./lead-forms";
import { SiteCard } from "./site-card";

export const metadata: Metadata = { title: "Lead" };

export default async function LeadPage({ params }: PageProps<"/leads/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase } = await requireUser();
  const [leadResult, contact, niches, site, google] = await Promise.all([
    supabase.rpc("get_lead", { p_id: id }),
    getContactContext(),
    listNiches(),
    // Os números da prévia dependem do site: seguem em fila só entre si.
    (async () => {
      const found = await supabase.from("sites").select("id").eq("lead_id", id).maybeSingle();
      const siteId = (unwrap(found) as { id: string } | null)?.id ?? null;
      const stats = siteId
        ? (unwrap(await supabase.rpc("site_stats", { p_site: siteId })) as Stats)
        : null;
      return { siteId, stats };
    })(),
    googleAvailable(),
  ]);
  const lead = unwrap(leadResult) as LeadDetail | null;
  if (!lead) notFound();
  const { siteId, stats } = site;
  const template = niches.find((n) => n.slug === lead.business.niche_slug)!.site_template;
  const followup = describeFollowup(lead, localDay());

  return (
    <>
      <Link href="/leads" className="inline-flex min-h-11 items-center gap-1 font-medium text-brand">
        <ChevronLeft aria-hidden className="size-5" /> Meus leads
      </Link>
      <h1 className="sr-only">{lead.business.name}</h1>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="card space-y-3">
            <StageControl lead={lead} />
            {followup && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-signal-soft p-3">
                <p className="font-medium">{followup.text}</p>
                <form action={completeAction.bind(null, lead.id)}>
                  <button type="submit" className="btn-secondary text-sm">
                    Concluir
                  </button>
                </form>
              </div>
            )}
          </div>
          <NoSiteNotice />
          <LocateBusiness business={lead.business} />
          <BusinessView
            // Recria o cartão quando a etapa muda.
            key={lead.status}
            inLead
            initial={lead.business}
            contact={contact}
          />
          {google && !lead.business.blocked && (
            <GoogleCheck businessId={lead.business.id} savedPlaceId={lead.business.google_place_id ?? null} />
          )}
          <OsmCredit />
        </div>

        <div className="space-y-4">
          <SiteCard leadId={lead.id} siteId={siteId} template={template} stats={stats} />
          <LeadForm lead={lead} />
          <section className="card space-y-3" aria-label="Notas">
            <h2 className="text-lg font-bold">Notas</h2>
            <NoteForm leadId={lead.id} />
            <ul className="space-y-2">
              {lead.notes.map((note) => (
                <li key={note.id} className="rounded-xl bg-paper p-3">
                  <p className="whitespace-pre-wrap break-words">{note.body}</p>
                  <p className="text-sm text-muted">{formatDateTime(note.created_at)}</p>
                </li>
              ))}
            </ul>
          </section>
          <section className="card space-y-2" aria-label="Histórico">
            <h2 className="text-lg font-bold">Histórico</h2>
            <ol className="divide-y divide-line">
              {lead.events.map((event) => (
                <li key={event.id} className="py-2">
                  <p className="font-medium">{describeEvent(event)}</p>
                  <p className="text-sm text-muted">{formatDateTime(event.created_at)}</p>
                  {event.type === "message_sent" && event.data.text && (
                    <details className="text-sm">
                      <summary className="cursor-pointer py-1 text-brand">Ver mensagem</summary>
                      <p className="whitespace-pre-wrap rounded-xl bg-paper p-3">{event.data.text}</p>
                    </details>
                  )}
                </li>
              ))}
            </ol>
          </section>
          <DangerZone lead={lead} />
        </div>
      </div>
    </>
  );
}
