"use client";

import { Download, List, Map as MapIcon, Plus, SlidersHorizontal } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { addToCrm } from "@/app/(app)/crm-actions";
import { BusinessCard } from "@/components/business/business-card";
import { useContact } from "@/components/business/contact-provider";
import type { MapArea } from "@/components/map/results-map";
import { api } from "@/lib/client-api";
import type { Business } from "@/lib/business";
import { businessesToCsv, downloadCsv } from "@/lib/csv";
import { localDay } from "@/lib/dates";
import {
  DEFAULT_FILTERS,
  distanceFrom,
  filterBusinesses,
  isChain,
  type Filters,
} from "@/lib/results";
import { useMediaQuery } from "@/lib/use-media-query";
import { FiltersPanel } from "./filters-panel";
import { LocateMore } from "./locate-more";
import { MapPanel } from "./map-panel";
import { NoSiteNotice, OsmCredit } from "./notice";

const PAGE = 40;

export function ResultsView({
  searchId,
  initial,
  title,
  origin,
  area,
}: {
  searchId: string;
  initial: Business[];
  /** Cidade ou estado pesquisado, usado no nome do arquivo CSV. */
  title: string;
  /** Centro do raio pesquisado, usado para ordenar por distância. */
  origin: { lat: number; lon: number } | null;
  area: MapArea;
}) {
  const { niches } = useContact();
  const [businesses, setBusinesses] = useState(initial);
  const [filters, setFilters] = useState<Filters>({ ...DEFAULT_FILTERS, origin });
  const [limit, setLimit] = useState(PAGE);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState("");
  const [mobileMap, setMobileMap] = useState(false);
  const wide = useMediaQuery("(min-width: 1024px)");
  const [verifying, setVerifying] = useState(() =>
    initial.some((b) => b.site_class === "verify" && !b.domain_checked_at),
  );

  const replace = useCallback((updated: Business[]) => {
    const byId = new Map(updated.map((b) => [b.id, b]));
    setBusinesses((list) => list.map((b) => byId.get(b.id) ?? b));
  }, []);

  // Confere os domínios de e-mail aos poucos, enquanto a lista já aparece.
  useEffect(() => {
    if (!verifying) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        let remaining = 1;
        while (remaining > 0) {
          const result = await api<{ updated: Business[]; remaining: number }>(
            `/api/searches/${searchId}/verify`,
            {},
            controller.signal,
          );
          replace(result.updated);
          remaining = result.updated.length > 0 ? result.remaining : 0;
        }
        setVerifying(false);
      } catch {
        if (!controller.signal.aborted) setVerifying(false);
      }
    }, 100);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [verifying, searchId, replace]);

  const categoryOf = useCallback((slug: string) => niches[slug]?.categorySlug ?? "", [niches]);
  const filtered = useMemo(
    () => filterBusinesses(businesses, filters, categoryOf),
    [businesses, filters, categoryOf],
  );

  const visible = filtered.slice(0, limit);
  const chains = businesses.filter((b) => !b.blocked && isChain(b)).length;
  const hiddenSites = businesses.filter(
    (b) => !b.blocked && !isChain(b) && b.site_class === "site",
  ).length;

  const options = useMemo(() => {
    const used = [...new Set(businesses.map((b) => b.niche_slug))];
    return {
      niches: used.map((slug) => ({ value: slug, label: niches[slug]?.name ?? slug })),
      categories: [
        ...new Map(used.map((s) => [niches[s]?.categorySlug, niches[s]?.category])),
      ].map(([value, label]) => ({ value: value ?? "", label: label ?? "" })),
      neighborhoods: [...new Set(businesses.map((b) => b.neighborhood).filter((n) => n !== null))].sort(
        (a, b) => a.localeCompare(b, "pt-BR"),
      ),
      sources: [...new Set(businesses.flatMap((b) => b.sources))],
    };
  }, [businesses, niches]);

  const change = (next: Filters) => {
    setFilters(next);
    setLimit(PAGE);
    setSelected(new Set());
  };

  // Rolagem infinita: carrega mais quando o botão chega perto da tela.
  const sentinel = useCallback((node: HTMLButtonElement | null) => {
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => entries[0].isIntersecting && setLimit((n) => n + PAGE),
      { rootMargin: "600px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const update = (next: Business) => {
    replace([next]);
    if (next.blocked) setMessage(`${next.name} não aparece mais nas buscas.`);
  };

  const chosen = filtered.filter((b) => selected.has(b.id));
  const target = chosen.length > 0 ? chosen : filtered;

  async function addMany() {
    const fresh = target.filter((b) => !b.lead);
    if (fresh.length === 0) return setMessage("Todas já estão no CRM.");
    const result = await addToCrm(fresh.map((b) => b.id));
    if (!result.ok) return setMessage(result.message);
    replace(fresh.map((b) => ({ ...b, lead: { id: "", status: "novo" as const } })));
    setSelected(new Set());
    setMessage(`${result.added} ${result.added === 1 ? "empresa adicionada" : "empresas adicionadas"} ao CRM.`);
  }

  function exportCsv() {
    downloadCsv(
      `radar-${title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-")}-${localDay()}.csv`,
      businessesToCsv(target, (b) => ({ city: b.city_name ?? "", uf: b.uf ?? "", niches })),
    );
  }

  return (
    <div className="space-y-4">
      <NoSiteNotice />

      <div role="tablist" aria-label="Tipo de empresa" className="segmented flex rounded-full">
        {([
          ["list", "Empresas"],
          ["chains", `Redes e franquias (${chains})`],
        ] as const).map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={filters.tab === tab}
            className="segment flex-1 !px-3"
            onClick={() => change({ ...filters, tab })}
          >
            {label}
          </button>
        ))}
      </div>

      <input
        type="search"
        className="input"
        aria-label="Buscar por texto"
        placeholder="Nome, rua, bairro ou telefone"
        value={filters.text}
        onChange={(e) => change({ ...filters, text: e.target.value })}
      />

      <details className="card !p-0">
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-4 font-semibold">
          <SlidersHorizontal aria-hidden className="size-5" /> Filtros e ordem
        </summary>
        <div className="border-t border-line p-4">
          <FiltersPanel filters={filters} onChange={change} {...options} />
        </div>
      </details>

      <p role="status" className="font-display flex items-center gap-2 text-2xl font-bold">
        {filtered.length} {filtered.length === 1 ? "empresa" : "empresas"}
        {verifying && (
          <span className="flex items-center gap-2 font-sans text-sm font-semibold text-muted">
            <span aria-hidden className="beacon" /> conferindo domínios…
          </span>
        )}
      </p>
      {filters.tab === "list" && !filters.siteClasses.includes("site") && hiddenSites > 0 && (
        <p className="text-sm text-muted">
          {hiddenSites} com site {hiddenSites === 1 ? "está escondida" : "estão escondidas"}. Marque
          “Tem site” nos filtros para ver.
        </p>
      )}

      {filtered.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex min-h-11 items-center gap-3 pr-2">
            <input
              type="checkbox"
              className="check"
              checked={chosen.length === filtered.length}
              onChange={(e) => setSelected(new Set(e.target.checked ? filtered.map((b) => b.id) : []))}
            />
            Selecionar todas
          </label>
          <button type="button" className="btn-secondary text-sm" onClick={addMany}>
            <Plus aria-hidden className="size-4" /> Adicionar {chosen.length > 0 ? chosen.length : "todas"} ao CRM
          </button>
          <button type="button" className="btn-secondary text-sm" onClick={exportCsv}>
            <Download aria-hidden className="size-4" /> CSV ({target.length})
          </button>
        </div>
      )}
      {message && <p role="status" className="rounded-xl bg-brand-soft px-3 py-2 font-medium">{message}</p>}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className={`space-y-3 ${mobileMap && !wide ? "hidden" : ""}`}>
      {filtered.length === 0 && (
        <p className="card">Nenhuma empresa com estes filtros.</p>
      )}
      <ul className="space-y-3">
        {visible.map((b) => (
          <li key={b.id}>
            <BusinessCard
              business={b}
              showCity={area.region.type === "state"}
              distance={filters.sort === "distance" ? distanceFrom(b, filters.origin) : null}
              selected={selected.has(b.id)}
              onSelect={(checked) => {
                const next = new Set(selected);
                if (checked) next.add(b.id);
                else next.delete(b.id);
                setSelected(next);
              }}
              onChange={update}
            />
          </li>
        ))}
      </ul>
      {filtered.length > limit && (
        <button ref={sentinel} type="button" className="btn-secondary w-full" onClick={() => setLimit(limit + PAGE)}>
          Mostrar mais
        </button>
      )}
        </div>
        {(wide || mobileMap) && (
          <div className="space-y-2 lg:sticky lg:top-4">
            <LocateMore businesses={filtered} onUpdate={(b) => replace([b])} />
            <MapPanel
              area={area}
              businesses={filtered}
              renderCard={(b) => <BusinessCard business={b} onChange={update} />}
            />
          </div>
        )}
      </div>
      {!wide && (
        <button
          type="button"
          className="btn above-dock !fixed right-4 z-[1040] shadow-lg"
          onClick={() => setMobileMap(!mobileMap)}
        >
          {mobileMap ? <List aria-hidden className="size-5" /> : <MapIcon aria-hidden className="size-5" />}
          {mobileMap ? "Ver lista" : "Ver mapa"}
        </button>
      )}
      <OsmCredit />
    </div>
  );
}
