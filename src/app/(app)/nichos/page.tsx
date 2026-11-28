import type { Metadata } from "next";
import Link from "next/link";
import { NicheIcon } from "@/components/niche-icon";
import type { NicheRow } from "@/lib/niche-rows";
import { listNiches } from "@/server/data";

export const metadata: Metadata = { title: "Nichos" };

export default async function NichesPage() {
  const niches = await listNiches();
  const categories = new Map<string, NicheRow[]>();
  for (const niche of niches) {
    categories.set(niche.category_name, [...(categories.get(niche.category_name) ?? []), niche]);
  }

  return (
    <>
      <h1 className="text-2xl font-bold">Nichos</h1>
      {niches.length === 0 && (
        <p className="card">
          Catálogo vazio. Rode no computador: <code>npm run carga:nichos</code>
        </p>
      )}
      {[...categories].map(([name, items]) => (
        <section key={name} className="space-y-2">
          <h2 className="font-bold text-muted">{name}</h2>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((niche) => (
              <li key={niche.slug}>
                <Link
                  href={`/nichos/${niche.slug}`}
                  className="flex min-h-14 items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2 font-medium hover:bg-brand-soft"
                >
                  <NicheIcon name={niche.icon} className="size-5 shrink-0 text-brand" />
                  {niche.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
