"use client";

import { X } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import type { MapArea } from "@/components/map/results-map";
import type { Business } from "@/lib/business";
import { legend, type ColorMode } from "@/lib/map-colors";

const ResultsMap = dynamic(() => import("@/components/map/results-map"), {
  ssr: false,
  loading: () => <p role="status" className="p-4">Carregando o mapa…</p>,
});

export function MapPanel({
  area,
  businesses,
  renderCard,
}: {
  area: MapArea;
  businesses: Business[];
  renderCard: (business: Business) => React.ReactNode;
}) {
  const [mode, setMode] = useState<ColorMode>("site");
  const [selected, setSelected] = useState<string | null>(null);
  const current = businesses.find((b) => b.id === selected);
  const missing = businesses.filter((b) => b.lat === null || b.lon === null).length;

  return (
    <section aria-label="Mapa" className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-sm font-medium">
          Cor por
          <select className="input !w-auto" value={mode} onChange={(e) => setMode(e.target.value as ColorMode)}>
            <option value="site">classe de site</option>
            <option value="crm">status no CRM</option>
          </select>
        </label>
        {missing > 0 && (
          <p className="text-sm text-muted">
            {missing} sem coordenada: {missing === 1 ? "aparece" : "aparecem"} só na lista.
          </p>
        )}
      </div>
      <div className="relative h-[62dvh] overflow-hidden rounded-2xl border border-line lg:h-[70dvh]">
        <ResultsMap area={area} businesses={businesses} mode={mode} selected={selected} onSelect={setSelected} />
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {legend(mode).map((item) => (
          <li key={item.label} className="flex items-center gap-1.5">
            <span aria-hidden className="size-3 rounded-full" style={{ background: item.color }} />
            {item.label}
          </li>
        ))}
      </ul>
      {current && (
        // No celular o cartão sobe por cima da tela; no computador fica abaixo do mapa.
        <div
          role="region"
          aria-label="Empresa selecionada"
          className="above-dock fixed inset-x-2 z-[1050] max-h-[65dvh] space-y-2 overflow-y-auto rounded-2xl shadow-2xl lg:static lg:max-h-none lg:shadow-none"
        >
          <button type="button" className="btn-secondary w-full" onClick={() => setSelected(null)}>
            <X aria-hidden className="size-4" /> Fechar
          </button>
          {renderCard(current)}
        </div>
      )}
    </section>
  );
}
