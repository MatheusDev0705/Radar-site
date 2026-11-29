import { Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { formatDateTime } from "@/lib/dates";
import { describeRegion } from "@/lib/overpass";
import { requireUser } from "@/server/auth";
import { listNiches, unwrap } from "@/server/data";
import type { SearchItem, SearchRecord } from "@/server/search";
import { deleteSearch } from "./actions";

export const metadata: Metadata = { title: "Minhas buscas" };

type Row = SearchRecord & {
  municipalities: { name: string; uf: string } | null;
};

export default async function HistoryPage() {
  const { supabase } = await requireUser();
  const [niches, searchResult] = await Promise.all([
    listNiches(),
    supabase.from("searches").select("*").order("created_at", { ascending: false }).limit(50),
  ]);
  const searches = unwrap(searchResult) as Row[];

  const [cityResult, itemResult] = await Promise.all([
    supabase
      .from("municipalities")
      .select("ibge_code,name,uf")
      .in("ibge_code", [...new Set(searches.map((s) => s.ibge_code).filter((c) => c !== null))]),
    supabase.from("search_items").select("*").in("search_id", searches.map((s) => s.id)),
  ]);
  const cities = new Map(
    (unwrap(cityResult) as { ibge_code: number; name: string; uf: string }[]).map((c) => [
      c.ibge_code,
      `${c.name} (${c.uf})`,
    ]),
  );
  const items = unwrap(itemResult) as (SearchItem & { search_id: string })[];
  const nicheName = new Map(niches.map((n) => [n.slug, n.name]));

  return (
    <>
      <h1 className="text-3xl font-bold sm:text-5xl">Minhas buscas</h1>
      {searches.length === 0 && (
        <p className="card">
          Você ainda não fez buscas.{" "}
          <Link href="/buscar" className="underline">Fazer a primeira</Link>.
        </p>
      )}
      <ul className="space-y-3">
        {searches.map((search) => {
          const mine = items.filter((i) => i.search_id === search.id);
          const done = mine.every((i) => i.status === "done");
          const found = mine.reduce((sum, i) => sum + i.found, 0);
          return (
            <li key={search.id} className="card flex items-start gap-3">
              <Link href={`/buscas/${search.id}`} className="min-w-0 flex-1">
                <p className="font-bold">
                  {search.ibge_code === null ? describeRegion(search.region) : cities.get(search.ibge_code)}
                </p>
                <p className="text-sm">
                  {search.niche_slugs.map((s) => nicheName.get(s) ?? s).join(", ")}
                </p>
                <p className="line-clamp-2 text-sm text-muted">{describeRegion(search.region)}</p>
                <p className="text-sm text-muted">
                  {formatDateTime(search.created_at)} · {done ? `${found} encontradas` : "incompleta"}
                </p>
              </Link>
              <form action={deleteSearch.bind(null, search.id)}>
                <button type="submit" className="btn-secondary !px-3" aria-label="Apagar esta busca">
                  <Trash2 aria-hidden className="size-4" />
                </button>
              </form>
            </li>
          );
        })}
      </ul>
    </>
  );
}
