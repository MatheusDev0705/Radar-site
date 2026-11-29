import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Stats } from "@/components/site-editor/preview-stats";
import { SiteEditor } from "@/components/site-editor/site-editor";
import { requireUser } from "@/server/auth";
import { getSettings, unwrap } from "@/server/data";
import { assetUrl, isLive, type SiteRow } from "@/server/sites";
import { PreviewPanel } from "./preview-panel";

export const metadata: Metadata = { title: "Editor do site" };

export default async function SitePage({ params }: PageProps<"/sites/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase } = await requireUser();
  const [siteResult, stats, settings] = await Promise.all([
    supabase.from("sites").select("*").eq("id", id).maybeSingle(),
    supabase.rpc("site_stats", { p_site: id }),
    getSettings(),
  ]);
  const site = unwrap(siteResult) as SiteRow | null;
  if (!site) notFound();

  return (
    <>
      <Link href={`/leads/${site.lead_id}`} className="inline-flex min-h-11 items-center gap-1 font-medium text-brand">
        <ChevronLeft aria-hidden className="size-5" /> Voltar ao lead
      </Link>
      <h1 className="text-3xl font-bold sm:text-4xl">Site de {site.content.name}</h1>
      <PreviewPanel
        siteId={site.id}
        code={site.preview_code}
        live={isLive(site)}
        expiresAt={site.expires_at}
        stats={unwrap(stats) as Stats}
        ownerReady={Boolean(settings.display_name && settings.whatsapp)}
      />
      <SiteEditor siteId={site.id} initial={site.content} assetBase={assetUrl("")} />
    </>
  );
}
