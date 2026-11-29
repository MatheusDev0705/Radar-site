"use client";

import { Building2, Grid2x2, LocateFixed, Map as MapIcon, Search } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SOURCE_LABELS } from "@/lib/business";
import { UFS, api } from "@/lib/client-api";
import type { LatLon } from "@/lib/geo";
import type { Region } from "@/lib/overpass";
import { CityPicker, type City } from "./city-picker";
import { NeighborhoodPicker, type NeighborhoodOption } from "./neighborhood-picker";

const RadiusMap = dynamic(() => import("@/components/map/radius-map"), {
  ssr: false,
  loading: () => <p role="status">Carregando o mapa…</p>,
});

export interface NicheOption {
  slug: string;
  name: string;
  category_slug: string;
  category_name: string;
}

const REGIONS = [
  { value: "city", label: "Cidade inteira", icon: Building2 },
  { value: "neighborhoods", label: "Bairros", icon: Grid2x2 },
  { value: "radius", label: "Raio no mapa", icon: LocateFixed },
  { value: "state", label: "Estado inteiro", icon: MapIcon },
] as const;

type SearchSource = "osm" | "cnpj";

export function SearchForm({
  niches,
  endpoint,
  timeoutSeconds,
  available,
}: {
  niches: NicheOption[];
  /** Fontes ligadas em Ajustes. */
  available: SearchSource[];
  endpoint: string;
  timeoutSeconds: number;
}) {
  const router = useRouter();
  const categories = [...new Map(niches.map((n) => [n.category_slug, n.category_name]))];

  const [city, setCity] = useState<City | null>(null);
  const [sources, setSources] = useState<SearchSource[]>(available);
  const [uf, setUf] = useState("RJ");
  const [category, setCategory] = useState(categories[0]?.[0] ?? "");
  const [chosen, setChosen] = useState<string[]>([]);
  const [regionType, setRegionType] = useState<Region["type"]>("city");
  const [neighborhoods, setNeighborhoods] = useState<NeighborhoodOption[]>([]);
  const [center, setCenter] = useState<LatLon | null>(null);
  const [km, setKm] = useState(2);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const inCategory = niches.filter((n) => n.category_slug === category);
  const allChosen = inCategory.every((n) => chosen.includes(n.slug));
  const chosenNames = niches.filter((n) => chosen.includes(n.slug)).map((n) => n.name);

  // Estado inteiro só existe no CNPJ; o raio, só no OpenStreetMap.
  const used = sources.filter((s) =>
    regionType === "state" ? s === "cnpj" : regionType === "radius" ? s === "osm" : true,
  );
  const unavailable =
    regionType === "state"
      ? "O estado inteiro usa a fonte CNPJ. Ligue-a em Ajustes e marque aqui."
      : regionType === "radius"
        ? "O raio no mapa usa o OpenStreetMap. Marque essa fonte."
        : "Escolha ao menos uma fonte.";

  function region(): Region | string {
    if (regionType === "city") return { type: "city" };
    if (regionType === "state") return { type: "state", uf };
    if (regionType === "neighborhoods") {
      return neighborhoods.length > 0
        ? { type: "neighborhoods", items: neighborhoods }
        : "Escolha ao menos um bairro.";
    }
    return center
      ? { type: "radius", lat: center.lat, lon: center.lon, meters: Math.round(km * 1000) }
      : "Toque no mapa para marcar o centro do raio.";
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const where = region();
    if (!city && regionType !== "state") return setError("Escolha a cidade na lista.");
    if (used.length === 0) return setError(unavailable);
    if (chosen.length === 0) return setError("Escolha ao menos um nicho.");
    if (typeof where === "string") return setError(where);

    setError("");
    setSending(true);
    try {
      const { id } = await api<{ id: string }>("/api/searches", {
        ibgeCode: regionType === "state" ? null : city!.ibge_code,
        niches: chosen,
        sources: used,
        region: where,
      });
      router.push(`/buscas/${id}`);
    } catch (e) {
      setError((e as Error).message);
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <section className="card space-y-4">
        <h2 className="text-xl font-bold">Onde</h2>
        <CityPicker
          value={city}
          onChange={(next) => {
            setCity(next);
            setNeighborhoods([]);
            setCenter(null);
          }}
        />
        <fieldset className="space-y-3">
          <legend className="font-medium">Região</legend>
          <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {REGIONS.map(({ value, label, icon: Icon }) => (
              <label key={value} className="choice group !min-h-20 flex-col justify-center !gap-1.5 text-center text-sm font-semibold">
                <input
                  type="radio"
                  name="region"
                  className="sr-only"
                  checked={regionType === value}
                  onChange={() => setRegionType(value)}
                />
                <Icon aria-hidden className="size-6 text-brand transition-transform duration-300 group-has-checked:scale-125" />
                {label}
              </label>
            ))}
          </div>
          {regionType === "state" && (
            <div className="space-y-1">
              <label htmlFor="state" className="block font-medium">
                Qual estado
              </label>
              <select id="state" className="input" value={uf} onChange={(e) => setUf(e.target.value)}>
                {UFS.map((code) => (
                  <option key={code}>{code}</option>
                ))}
              </select>
              <p className="text-sm text-muted">Mostra até 3.000 empresas, as abertas há menos tempo.</p>
            </div>
          )}
          {(regionType === "neighborhoods" || regionType === "radius") && !city && (
            <p className="text-muted">Escolha a cidade primeiro.</p>
          )}
          {regionType === "neighborhoods" && city && (
            <NeighborhoodPicker
              key={city.ibge_code}
              ibgeCode={city.ibge_code}
              endpoint={endpoint}
              timeoutSeconds={timeoutSeconds}
              selected={neighborhoods}
              onChange={setNeighborhoods}
            />
          )}
          {regionType === "radius" && city && (
            <div className="space-y-2">
              <p className="text-sm text-muted">Toque no mapa para marcar o centro.</p>
              <RadiusMap
                key={city.ibge_code}
                ibgeCode={city.ibge_code}
                center={center}
                meters={km * 1000}
                onPick={setCenter}
              />
              <label htmlFor="radius" className="block font-medium">
                Raio: {km.toLocaleString("pt-BR")} km
              </label>
              <input
                id="radius"
                type="range"
                min={0.5}
                max={15}
                step={0.5}
                value={km}
                onChange={(e) => setKm(Number(e.target.value))}
                className="h-11 w-full accent-brand"
              />
            </div>
          )}
        </fieldset>
      </section>

      {available.length > 1 && (
        <fieldset className="card">
          <legend className="sr-only">Fontes</legend>
          <h2 className="mb-2 text-xl font-bold">Fontes</h2>
          {available.map((source) => (
            <label key={source} className="choice mb-2 last:mb-0">
              <input
                type="checkbox"
                className="check"
                checked={sources.includes(source)}
                onChange={(e) =>
                  setSources(e.target.checked ? [...sources, source] : sources.filter((s) => s !== source))
                }
              />
              {SOURCE_LABELS[source]}
            </label>
          ))}
        </fieldset>
      )}

      <section className="card space-y-3">
        <h2 className="text-xl font-bold">O quê</h2>
        <div className="space-y-1">
          <label htmlFor="category" className="block font-medium">
            Categoria
          </label>
          <select id="category" className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map(([slug, name]) => (
              <option key={slug} value={slug}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 font-semibold">
          <input
            type="checkbox"
            className="check"
            checked={allChosen}
            onChange={(e) => {
              const slugs = inCategory.map((n) => n.slug);
              const rest = chosen.filter((s) => !slugs.includes(s));
              setChosen(e.target.checked ? [...rest, ...slugs] : rest);
            }}
          />
          Categoria inteira
        </label>
        {/* A chave anima a lista quando a categoria muda. */}
        <div key={category} className="page-enter grid gap-2 sm:grid-cols-2">
          {inCategory.map((n) => (
            <label key={n.slug} className="choice">
              <input
                type="checkbox"
                className="check"
                checked={chosen.includes(n.slug)}
                onChange={(e) =>
                  setChosen(
                    e.target.checked ? [...chosen, n.slug] : chosen.filter((s) => s !== n.slug),
                  )
                }
              />
              {n.name}
            </label>
          ))}
        </div>
        {chosenNames.length > 0 && (
          <p className="text-sm text-muted">Escolhidos: {chosenNames.join(", ")}</p>
        )}
      </section>

      {error && (
        <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 font-medium text-danger">
          {error}
        </p>
      )}
      {/* Com um nicho escolhido, o botão acompanha a rolagem no celular. */}
      <div className={chosen.length > 0 ? "above-dock sticky z-20 md:static" : ""}>
        <button type="submit" className="btn min-h-14 w-full text-lg shadow-xl sm:w-auto sm:px-10" disabled={sending}>
          <Search aria-hidden className={`size-5 ${sending ? "animate-spin" : ""}`} />
          {sending ? "Criando a busca…" : "Buscar empresas"}
        </button>
      </div>
    </form>
  );
}
