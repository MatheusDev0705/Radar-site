"use client";

import { useEffect, useState } from "react";
import { UFS, api } from "@/lib/client-api";

export interface City {
  ibge_code: number;
  name: string;
  uf: string;
}

export function CityPicker({
  value,
  onChange,
}: {
  value: City | null;
  onChange: (city: City | null) => void;
}) {
  const [uf, setUf] = useState(value?.uf ?? "RJ");
  const [text, setText] = useState(value?.name ?? "");
  const [options, setOptions] = useState<City[]>([]);
  const [error, setError] = useState("");
  const searching = !value && text.trim().length >= 2;

  useEffect(() => {
    if (!searching) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ uf, q: text });
        setOptions(await api<City[]>(`/api/municipios?${params}`, undefined, controller.signal));
        setError("");
      } catch (e) {
        if (!controller.signal.aborted) setError((e as Error).message);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [uf, text, searching]);

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[6rem_1fr] gap-3">
        <div className="space-y-1">
          <label htmlFor="uf" className="block font-medium">
            Estado
          </label>
          <select
            id="uf"
            className="input"
            value={uf}
            onChange={(e) => {
              setUf(e.target.value);
              setText("");
              setOptions([]);
              onChange(null);
            }}
          >
            {UFS.map((code) => (
              <option key={code}>{code}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="city" className="block font-medium">
            Cidade
          </label>
          <input
            id="city"
            className="input"
            autoComplete="off"
            placeholder="Digite o nome"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (value) onChange(null);
            }}
          />
        </div>
      </div>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      {searching && options.length > 0 && (
        <ul aria-label="Cidades encontradas" className="divide-y divide-line rounded-xl border border-line bg-surface">
          {options.map((city) => (
            <li key={city.ibge_code}>
              <button
                type="button"
                className="min-h-11 w-full px-3 text-left hover:bg-brand-soft"
                onClick={() => {
                  setText(city.name);
                  setOptions([]);
                  onChange(city);
                }}
              >
                {city.name} ({city.uf})
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
