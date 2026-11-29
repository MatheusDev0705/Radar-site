"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Echoes, Scope } from "@/components/radar/scope";
import type { Source } from "@/lib/business";
import { api } from "@/lib/client-api";
import { fetchSearchElements, type SearchPlan } from "@/lib/run-search";

const BATCH = 150;

interface CnpjStep {
  processed: number;
  done: boolean;
  truncated?: boolean;
}

/**
 * Faz a busca em etapas, uma fonte por vez. No OpenStreetMap o navegador
 * consulta a Overpass e envia os resultados em lotes; no CNPJ o servidor lê a
 * base aos poucos. Se a tela for fechada, o que falta continua pendente.
 */
export function SearchRunner({
  searchId,
  sources,
  plan,
}: {
  searchId: string;
  /** Fontes ainda pendentes. */
  sources: Source[];
  /** Consulta do OpenStreetMap, quando ele está pendente. */
  plan: SearchPlan | null;
}) {
  const router = useRouter();
  const [status, setStatus] = useState("Preparando a busca…");
  const [errors, setErrors] = useState<string[]>([]);
  const [round, setRound] = useState(0);
  const key = sources.join(",");

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function openStreetMap(search: SearchPlan) {
      const elements = await fetchSearchElements(search, {
        signal,
        onStatus: setStatus,
        loadBoundary: () => api(`/api/municipios/${search.ibgeCode}/limite`, undefined, signal),
      });
      for (let i = 0; i < elements.length; i += BATCH) {
        setStatus(`OpenStreetMap: salvando ${Math.min(i + BATCH, elements.length)} de ${elements.length}…`);
        const batch = elements.slice(i, i + BATCH).map(({ type, id, lat, lon, center, tags }) => ({
          type, id, lat, lon, center, tags,
        }));
        await api(`/api/searches/${searchId}/ingest`, { elements: batch }, signal);
      }
    }

    async function cnpj() {
      let step: CnpjStep = { processed: 0, done: false };
      while (!step.done) {
        setStatus(`CNPJ: ${step.processed} empresas lidas…`);
        step = await api<CnpjStep>(`/api/searches/${searchId}/cnpj`, { offset: step.processed }, signal);
      }
    }

    // Um respiro antes de começar evita consultas em dobro quando a tela remonta.
    const timer = setTimeout(async () => {
      const failed: string[] = [];
      for (const source of key.split(",") as Source[]) {
        try {
          if (source === "cnpj") await cnpj();
          else if (plan) await openStreetMap(plan);
          await api(`/api/searches/${searchId}/finish`, { error: null, source }, signal);
        } catch (e) {
          if (signal.aborted) return;
          const message = (e as Error).message;
          failed.push(message);
          await api(`/api/searches/${searchId}/finish`, { error: message.slice(0, 300), source }).catch(() => {});
        }
      }
      if (signal.aborted) return;
      if (failed.length > 0) setErrors(failed);
      // Mostra o que deu certo mesmo quando uma fonte falha.
      router.refresh();
    }, 100);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchId, key, plan, router, round]);

  if (errors.length > 0) {
    return (
      <div role="alert" className="card space-y-3 !border-danger">
        {errors.map((error) => (
          <p key={error} className="font-semibold text-danger">{error}</p>
        ))}
        <button
          type="button"
          className="btn"
          onClick={() => {
            setErrors([]);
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
    // Durante a busca a varredura gira mais depressa.
    <div className="chart-panel flex flex-col items-center gap-5 rounded-[2rem] px-6 py-8 text-center text-scope-text [--center-x:50%] [--center-y:35%] [--sweep:2.4s]">
      <Scope className="w-56">
        {/* Sinais que acendem enquanto a busca acontece. */}
        <Echoes points={[[68, 30], [28, 62], [62, 72], [38, 24], [78, 55], [45, 41]]} />
      </Scope>
      {/* A chave faz cada etapa entrar com um salto. */}
      <p key={status.split(":")[0]} role="status" className="pop font-display text-xl font-semibold">{status}</p>
      <p className="text-sm opacity-80">
        Deixe esta tela aberta. Em cidades grandes a busca leva mais de um minuto.
      </p>
    </div>
  );
}
