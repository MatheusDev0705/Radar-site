import { History } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SearchForm } from "@/components/search/search-form";
import { getSettings, listNiches } from "@/server/data";

export const metadata: Metadata = { title: "Buscar" };

export default async function SearchPage() {
  const [niches, settings] = await Promise.all([listNiches(), getSettings()]);
  const available = [
    settings.source_osm_enabled && ("osm" as const),
    settings.source_cnpj_enabled && ("cnpj" as const),
  ].filter((s) => s !== false);

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-bold sm:text-5xl">Buscar empresas</h1>
        <Link href="/buscas" className="btn-secondary !px-3 text-sm">
          <History aria-hidden className="size-4" /> Histórico
        </Link>
      </div>
      <p>
        Já achou a empresa no Maps?{" "}
        <Link href="/empresas/nova" className="font-semibold text-brand underline">
          Adicionar à mão
        </Link>
      </p>
      {available.length > 0 ? (
        <SearchForm
          niches={niches.map(({ slug, name, category_slug, category_name }) => ({
            slug, name, category_slug, category_name,
          }))}
          available={available}
          endpoint={settings.overpass_url}
          timeoutSeconds={settings.overpass_timeout_seconds}
        />
      ) : (
        <p className="card">
          Todas as fontes estão desligadas. Ligue uma em{" "}
          <Link href="/configuracoes" className="underline">Ajustes</Link>.
        </p>
      )}
    </>
  );
}
