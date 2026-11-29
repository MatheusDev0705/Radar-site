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
      <h1 className="text-3xl font-bold sm:text-5xl">Nichos</h1>
      {niches.length === 0 && (
        <p className="card">
          Catálogo vazio. Rode no computador: <code>npm run carga:nichos</code>
        </p>
      )}
      {[...categories].map(([name, items]) => (
        <section key={name} className="space-y-3">
          <h2 className="pt-2 text-xl font-bold">{name}</h2>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((niche) => (
              <li key={niche.slug}>
                <Link
                  href={`/nichos/${niche.slug}`}
                  className="group flex min-h-16 items-center gap-3 rounded-full border border-line bg-surface py-2 pr-4 pl-2 font-semibold transition duration-200 hover:-translate-y-0.5 hover:border-brand hover:shadow-lg active:scale-[0.98]"
                >
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand transition-colors duration-300 group-hover:bg-scope group-hover:text-scope-light">
                    <NicheIcon name={niche.icon} className="size-5 transition-transform duration-300 group-hover:scale-125 group-hover:-rotate-6" />
                  </span>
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
