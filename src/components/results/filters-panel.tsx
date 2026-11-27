"use client";

import { SITE_CLASSES, SITE_CLASS_LABELS, SOURCE_LABELS, type Source } from "@/lib/business";
import { DEFAULT_FILTERS, type Filters, type SortKey } from "@/lib/results";

interface Option {
  value: string;
  label: string;
}

function Select({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-center gap-3">
      <input type="checkbox" className="size-5 accent-brand" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

export function FiltersPanel({
  filters,
  onChange,
  categories,
  niches,
  neighborhoods,
  sources,
}: {
  filters: Filters;
  onChange: (filters: Filters) => void;
  categories: Option[];
  niches: Option[];
  neighborhoods: string[];
  sources: Source[];
}) {
  const set = <K extends keyof Filters>(key: K, value: Filters[K]) =>
    onChange({ ...filters, [key]: value });
  const all = (label: string, options: Option[]) => [{ value: "", label }, ...options];

  function sortBy(sort: SortKey) {
    if (sort !== "distance" || filters.origin) return set("sort", sort);
    navigator.geolocation?.getCurrentPosition(
      ({ coords }) =>
        onChange({ ...filters, sort, origin: { lat: coords.latitude, lon: coords.longitude } }),
      () => alert("Não deu para saber onde você está. Libere a localização no navegador."),
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {categories.length > 1 && (
          <Select id="f-category" label="Categoria" value={filters.category} options={all("Todas", categories)} onChange={(v) => set("category", v)} />
        )}
        <Select id="f-niche" label="Nicho" value={filters.niche} options={all("Todos", niches)} onChange={(v) => set("niche", v)} />
        <Select id="f-neighborhood" label="Bairro" value={filters.neighborhood} options={all("Todos", neighborhoods.map((n) => ({ value: n, label: n })))} onChange={(v) => set("neighborhood", v)} />
        <Select id="f-source" label="Fonte" value={filters.source} options={all("Todas", sources.map((s) => ({ value: s, label: SOURCE_LABELS[s] })))} onChange={(v) => set("source", v as Filters["source"])} />
        <Select
          id="f-opened" label="Aberta há até" value={String(filters.openedWithinYears)}
          options={[{ value: "0", label: "Qualquer data" }, ...[1, 2, 3, 5].map((n) => ({ value: String(n), label: `${n} ${n === 1 ? "ano" : "anos"}` }))]}
          onChange={(v) => set("openedWithinYears", Number(v))}
        />
        <Select
          id="f-sort" label="Ordenar por" value={filters.sort}
          options={[
            { value: "score", label: "Pontuação" },
            { value: "name", label: "Nome" },
            { value: "opened", label: "Data de abertura" },
            { value: "distance", label: "Distância de mim" },
          ]}
          onChange={(v) => sortBy(v as SortKey)}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="f-score" className="block text-sm font-medium">
          Pontuação mínima: {filters.minScore}
        </label>
        <input id="f-score" type="range" min={0} max={100} step={5} value={filters.minScore} onChange={(e) => set("minScore", Number(e.target.value))} className="h-11 w-full accent-brand" />
      </div>
      <fieldset className="flex flex-wrap gap-x-5">
        <legend className="text-sm font-medium">Classe de site</legend>
        {SITE_CLASSES.map((siteClass) => (
          <Check
            key={siteClass}
            label={SITE_CLASS_LABELS[siteClass]}
            checked={filters.siteClasses.includes(siteClass)}
            onChange={(v) =>
              set("siteClasses", v ? [...filters.siteClasses, siteClass] : filters.siteClasses.filter((c) => c !== siteClass))
            }
          />
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-x-5">
        <Check label="Só com celular" checked={filters.mobileOnly} onChange={(v) => set("mobileOnly", v)} />
        <Check label="Com e-mail" checked={filters.withEmail} onChange={(v) => set("withEmail", v)} />
        <Check label="Esconder quem já está no CRM" checked={filters.hideInCrm} onChange={(v) => set("hideInCrm", v)} />
      </div>
      <button type="button" className="btn-secondary" onClick={() => onChange({ ...DEFAULT_FILTERS, tab: filters.tab })}>
        Limpar filtros
      </button>
    </div>
  );
}
