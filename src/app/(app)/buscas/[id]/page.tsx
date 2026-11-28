import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContactProvider } from "@/components/business/contact-provider";
import { ResultsView } from "@/components/results/results-view";
import { SearchRunner } from "@/components/search/search-runner";
import { SOURCE_LABELS, type Business } from "@/lib/business";
import { formatDateTime } from "@/lib/dates";
import type { MultiPolygon } from "@/lib/geo";
import { describeRegion } from "@/lib/overpass";
import { requireUser } from "@/server/auth";
import { getSettings, listNiches, unwrap } from "@/server/data";
import { getContactContext } from "@/server/messaging";
import { loadSearch } from "@/server/search";
import { RefreshButton } from "./refresh-button";

export const metadata: Metadata = { title: "Resultados" };

export default async function SearchResultsPage({ params }: PageProps<"/buscas/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const context = await requireUser();
  const loaded = await loadSearch(context, id);
  if (!loaded) notFound();
  const { search, items } = loaded;

  const [cityResult, niches, settings, results, contact] = await Promise.all([
    search.ibge_code === null
      ? null
      : context.supabase.from("municipalities").select("name,uf").eq("ibge_code", search.ibge_code).single(),
    listNiches(),
    getSettings(),
    context.supabase.rpc("search_businesses", { p_search: id }),
    getContactContext(),
  ]);
  const city = cityResult && (unwrap(cityResult) as { name: string; uf: string });
  const heading = city
    ? `${city.name} (${city.uf})`
    : search.region.type === "state"
      ? `Estado: ${search.region.uf}`
      : "Resultados";
  const businesses = unwrap(results) as Business[];
  const pending = items.filter((i) => i.status !== "done");
  const nicheName = new Map(niches.map((n) => [n.slug, n.name]));
  const cachedAt = items.find((i) => i.from_cache)?.fetched_at;

  const outlines =
    search.region.type === "neighborhoods"
      ? (unwrap(
          await context.supabase
            .from("neighborhoods")
            .select("geometry")
            .in("osm_id", search.region.items.map((i) => i.id)),
        ) as { geometry: MultiPolygon }[])
      : [];

  return (
    <>
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">{heading}</h1>
        <p className="text-muted">{describeRegion(search.region)}</p>
      </div>

      <section className="space-y-2" aria-label="Fontes consultadas">
        <ul className="flex flex-wrap gap-2">
          {items.map((item) => (
            <li key={item.id} className="rounded-full border border-line bg-surface px-3 py-1 text-sm">
              {nicheName.get(item.niche_slug)}:{" "}
              <strong>
                {item.status === "done"
                  ? `${SOURCE_LABELS[item.source]}: ${item.found} ${item.found === 1 ? "encontrada" : "encontradas"}`
                  : `${SOURCE_LABELS[item.source]}: ${item.status === "error" ? "falhou" : "pendente"}`}
              </strong>
            </li>
          ))}
        </ul>
        {cachedAt && (
          <p className="text-sm text-muted">
            Resultado guardado em {formatDateTime(cachedAt)}. Vale por 7 dias.
          </p>
        )}
        {pending.length === 0 && (
          <div className="flex flex-wrap gap-2">
            <RefreshButton
              ibgeCode={search.ibge_code}
              niches={search.niche_slugs}
              sources={[...new Set(items.map((i) => i.source))]}
              region={search.region}
            />
          </div>
        )}
      </section>

      {pending.length > 0 && (
        <SearchRunner
          searchId={id}
          // O CNPJ vem primeiro: é rápido e não depende de servidor público.
          sources={[...new Set(pending.map((i) => i.source))].sort()}
          plan={
            search.ibge_code !== null && pending.some((i) => i.source === "osm")
              ? {
                  ibgeCode: search.ibge_code,
                  region: search.region,
                  selectors: niches
                    .filter((n) => pending.some((i) => i.source === "osm" && i.niche_slug === n.slug))
                    .flatMap((n) => n.osm_selectors),
                  endpoint: settings.overpass_url,
                  timeoutSeconds: settings.overpass_timeout_seconds,
                }
              : null
          }
        />
      )}
      {/* Com uma fonte pendente, as empresas das outras já aparecem. */}
      {(pending.length === 0 || businesses.length > 0) && (
        <ContactProvider value={contact}>
          <ResultsView
            // Recria a lista quando a busca termina.
            key={`${id}-${businesses.length}`}
            searchId={id}
            initial={businesses}
            title={city ? city.name : heading}
            origin={search.region.type === "radius" ? search.region : null}
            area={{
              ibgeCode: search.ibge_code,
              region: search.region,
              neighborhoods: outlines.map((o) => o.geometry),
            }}
          />
        </ContactProvider>
      )}
    </>
  );
}
