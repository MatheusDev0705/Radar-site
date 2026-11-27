import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteEditor } from "@/components/site-editor/site-editor";
import { requireUser } from "@/server/auth";
import { unwrap } from "@/server/data";
import { assetUrl, type SiteRow } from "@/server/sites";

export const metadata: Metadata = { title: "Editor do site" };

export default async function SitePage({ params }: PageProps<"/sites/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase } = await requireUser();
  const site = unwrap(
    await supabase.from("sites").select("*").eq("id", id).maybeSingle(),
  ) as SiteRow | null;
  if (!site) notFound();

  return (
    <>
      <Link href={`/leads/${site.lead_id}`} className="inline-flex min-h-11 items-center gap-1 font-medium text-brand">
        <ChevronLeft aria-hidden className="size-5" /> Voltar ao lead
      </Link>
      <h1 className="text-2xl font-bold">Site de {site.content.name}</h1>
      <SiteEditor siteId={site.id} initial={site.content} assetBase={assetUrl("")} />
    </>
  );
}
