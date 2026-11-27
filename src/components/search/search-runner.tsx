"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/client-api";
import { fetchSearchElements, type SearchPlan } from "@/lib/run-search";

const BATCH = 150;

/**
 * Faz a busca no navegador: consulta a Overpass e envia os resultados em lotes.
 * Se a tela for fechada, os itens continuam pendentes e a busca recomeça ao abrir.
 */
export function SearchRunner({ searchId, plan }: { searchId: string; plan: SearchPlan }) {
  const router = useRouter();
  const [status, setStatus] = useState("Preparando a busca…");
  const [error, setError] = useState("");
  const [round, setRound] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    // Um respiro antes de começar evita consultas em dobro quando a tela remonta.
    const timer = setTimeout(async () => {
      try {
        const elements = await fetchSearchElements(plan, {
          signal,
          onStatus: setStatus,
          loadBoundary: () => api(`/api/municipios/${plan.ibgeCode}/limite`, undefined, signal),
        });
        for (let i = 0; i < elements.length; i += BATCH) {
          setStatus(
            `OpenStreetMap: salvando ${Math.min(i + BATCH, elements.length)} de ${elements.length}…`,
          );
          const batch = elements.slice(i, i + BATCH).map(({ type, id, lat, lon, center, tags }) => ({
            type, id, lat, lon, center, tags,
          }));
          await api(`/api/searches/${searchId}/ingest`, { elements: batch }, signal);
        }
        await api(`/api/searches/${searchId}/finish`, { error: null }, signal);
        router.refresh();
      } catch (e) {
        if (signal.aborted) return;
        const message = (e as Error).message;
        setError(message);
        await api(`/api/searches/${searchId}/finish`, { error: message.slice(0, 300) }).catch(() => {});
      }
    }, 100);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchId, plan, router, round]);

  if (error) {
    return (
      <div role="alert" className="card space-y-3 !border-danger">
        <p className="font-semibold text-danger">{error}</p>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setError("");
            setStatus("Preparando a busca…");
            setRound((n) => n + 1);
          }}
        >
          Tentar de novo
        </button>
      </div>
    );
  }

  return (
    <div className="card space-y-2">
      <p role="status" className="font-semibold">{status}</p>
      <progress className="w-full accent-brand" aria-label="Busca em andamento" />
      <p className="text-sm text-muted">
        Deixe esta tela aberta. Em cidades grandes a consulta leva mais de um minuto.
      </p>
    </div>
  );
}
