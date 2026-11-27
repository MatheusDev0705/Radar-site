"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client-api";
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
  { value: "city", label: "Cidade inteira" },
  { value: "neighborhoods", label: "Bairros" },
  { value: "radius", label: "Raio no mapa" },
] as const;

export function SearchForm({
  niches,
  endpoint,
  timeoutSeconds,
}: {
  niches: NicheOption[];
  endpoint: string;
  timeoutSeconds: number;
}) {
  const router = useRouter();
  const categories = [...new Map(niches.map((n) => [n.category_slug, n.category_name]))];

  const [city, setCity] = useState<City | null>(null);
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

  function region(): Region | string {
    if (regionType === "city") return { type: "city" };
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
    if (!city) return setError("Escolha a cidade na lista.");
    if (chosen.length === 0) return setError("Escolha ao menos um nicho.");
    if (typeof where === "string") return setError(where);

    setError("");
    setSending(true);
    try {
      const { id } = await api<{ id: string }>("/api/searches", {
        ibgeCode: city.ibge_code,
        niches: chosen,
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
        <h2 className="text-lg font-bold">Onde</h2>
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
          <div className="mt-1 grid grid-cols-3 gap-2">
            {REGIONS.map((option) => (
              <label
                key={option.value}
                className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-line px-2 text-center text-sm font-semibold has-checked:border-brand has-checked:bg-brand-soft"
              >
                <input
                  type="radio"
                  name="region"
                  className="sr-only"
                  checked={regionType === option.value}
                  onChange={() => setRegionType(option.value)}
                />
                {option.label}
              </label>
            ))}
          </div>
          {regionType !== "city" && !city && <p className="text-muted">Escolha a cidade primeiro.</p>}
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

      <section className="card space-y-3">
        <h2 className="text-lg font-bold">O quê</h2>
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
        <label className="flex min-h-11 items-center gap-3 font-semibold">
          <input
            type="checkbox"
            className="size-5 accent-brand"
            checked={allChosen}
            onChange={(e) => {
              const slugs = inCategory.map((n) => n.slug);
              const rest = chosen.filter((s) => !slugs.includes(s));
              setChosen(e.target.checked ? [...rest, ...slugs] : rest);
            }}
          />
          Categoria inteira
        </label>
        <div className="grid gap-x-4 sm:grid-cols-2">
          {inCategory.map((n) => (
            <label key={n.slug} className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                className="size-5 accent-brand"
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
      <button type="submit" className="btn w-full sm:w-auto" disabled={sending}>
        {sending ? "Criando a busca…" : "Buscar empresas"}
      </button>
    </form>
  );
}
