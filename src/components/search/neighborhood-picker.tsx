"use client";

import { useEffect, useState } from "react";
import { batchBySize } from "@/lib/batch";
import { api } from "@/lib/client-api";
import { buildNeighborhoodQuery, parseNeighborhoods, runOverpass } from "@/lib/overpass";
import { normalizeText } from "@/lib/text";

export interface NeighborhoodOption {
  id: number;
  name: string;
}

/** Bairros da cidade: vêm do banco ou, na primeira vez, do OpenStreetMap. */
export function NeighborhoodPicker({
  ibgeCode,
  endpoint,
  timeoutSeconds,
  selected,
  onChange,
}: {
  ibgeCode: number;
  endpoint: string;
  timeoutSeconds: number;
  selected: NeighborhoodOption[];
  onChange: (items: NeighborhoodOption[]) => void;
}) {
  const [items, setItems] = useState<NeighborhoodOption[] | null>(null);
  const [status, setStatus] = useState("Carregando bairros…");
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");
  const [round, setRound] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const url = `/api/municipios/${ibgeCode}/bairros`;

    (async () => {
      try {
        let list = await api<NeighborhoodOption[]>(url, undefined, controller.signal);
        if (list.length === 0) {
          setStatus("Baixando os bairros do OpenStreetMap (pode levar um minuto)…");
          const response = await runOverpass({
            endpoint,
            timeoutSeconds,
            query: buildNeighborhoodQuery(ibgeCode, timeoutSeconds),
            signal: controller.signal,
            onRetry: (_attempt, seconds) =>
              setStatus(`Servidor ocupado. Nova tentativa em ${seconds} segundos…`),
          });
          const parsed = parseNeighborhoods(response.elements);
          // Em lotes: a hospedagem recusa envios acima de 4,5 MB.
          for (const neighborhoods of batchBySize(parsed, 40, 3_000_000)) {
            await api(url, { neighborhoods }, controller.signal);
          }
          list = parsed.map(({ id, name }) => ({ id, name }));
        }
        list.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
        setItems(list);
      } catch (e) {
        if (!controller.signal.aborted) setError((e as Error).message);
      }
    })();
    return () => controller.abort();
  }, [ibgeCode, endpoint, timeoutSeconds, round]);

  if (error) {
    return (
      <div role="alert" className="space-y-2 rounded-xl bg-danger-soft p-3">
        <p>{error}</p>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            setError("");
            setStatus("Carregando bairros…");
            setRound((n) => n + 1);
          }}
        >
          Tentar de novo
        </button>
      </div>
    );
  }
  if (!items) return <p role="status">{status}</p>;
  if (items.length === 0) {
    return (
      <p className="rounded-xl bg-signal-soft p-3">
        O OpenStreetMap não tem os bairros desta cidade. Use a cidade inteira ou um raio no mapa.
      </p>
    );
  }

  const term = normalizeText(filter);
  const visible = items.filter((n) => normalizeText(n.name).includes(term));
  const isSelected = (id: number) => selected.some((s) => s.id === id);

  return (
    <div className="space-y-2">
      <label htmlFor="neighborhood-filter" className="block font-medium">
        Bairros ({selected.length} escolhidos)
      </label>
      <input
        id="neighborhood-filter"
        className="input"
        placeholder="Filtrar pelo nome"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />
      {selected.length > 0 && (
        <p className="text-sm text-muted">{selected.map((s) => s.name).join(", ")}</p>
      )}
      <ul className="max-h-64 overflow-y-auto rounded-xl border border-line bg-surface">
        {visible.map((n) => (
          <li key={n.id}>
            <label className="flex min-h-11 items-center gap-3 px-3 hover:bg-brand-soft">
              <input
                type="checkbox"
                className="check"
                checked={isSelected(n.id)}
                onChange={(e) =>
                  onChange(
                    e.target.checked ? [...selected, n] : selected.filter((s) => s.id !== n.id),
                  )
                }
              />
              {n.name}
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}
