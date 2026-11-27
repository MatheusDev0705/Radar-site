import { Globe, Pencil } from "lucide-react";
import Link from "next/link";
import type { SiteTemplate } from "@data/niches/types";
import { createSite } from "@/app/(app)/sites/actions";
import { PreviewStats, type Stats } from "@/components/site-editor/preview-stats";
import { TEMPLATES, TEMPLATE_NAMES } from "@/lib/site/render";

export function SiteCard({
  leadId,
  siteId,
  template,
  stats,
}: {
  leadId: string;
  siteId: string | null;
  template: SiteTemplate;
  stats: Stats | null;
}) {
  return (
    <section className="card space-y-3" aria-label="Site">
      <h2 className="text-lg font-bold">Site</h2>
      {siteId ? (
        <Link href={`/sites/${siteId}`} className="btn w-full sm:w-auto">
          <Pencil aria-hidden className="size-4" /> Editar site
        </Link>
      ) : TEMPLATES[template] ? (
        <form action={createSite.bind(null, leadId)}>
          <button type="submit" className="btn w-full sm:w-auto">
            <Globe aria-hidden className="size-4" /> Criar site
          </button>
        </form>
      ) : (
        <p className="text-muted">
          O modelo “{TEMPLATE_NAMES[template]}” ainda não está pronto. Por enquanto só o de oficina
          está disponível.
        </p>
      )}
      {stats && <PreviewStats stats={stats} />}
    </section>
  );
}
