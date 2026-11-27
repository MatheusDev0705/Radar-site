import type { Metadata } from "next";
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
      <h1 className="text-2xl font-bold">Meus leads</h1>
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
