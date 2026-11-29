import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { Lead } from "@/lib/crm";
import { localDay } from "@/lib/dates";
import { requireUser } from "@/server/auth";
import { listNiches, unwrap } from "@/server/data";
import { LeadsView } from "./leads-view";

export const metadata: Metadata = { title: "Meus leads" };

export default async function LeadsPage({ searchParams }: PageProps<"/leads">) {
  const { visao } = await searchParams;
  const { supabase } = await requireUser();
  const [niches, result] = await Promise.all([listNiches(), supabase.rpc("crm_leads")]);

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-bold sm:text-5xl">Meus leads</h1>
        <Link href="/empresas/nova" className="btn !px-3 text-sm">
          <Plus aria-hidden className="size-4" /> Adicionar empresa
        </Link>
      </div>
      <LeadsView
        leads={unwrap(result) as Lead[]}
        today={localDay()}
        view={visao === "colunas" ? "kanban" : "list"}
        niches={Object.fromEntries(
          niches.map((n) => [n.slug, { name: n.name, category: n.category_name }]),
        )}
      />
    </>
  );
}
