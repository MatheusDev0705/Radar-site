"use client";

import { Copy, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore, useTransition } from "react";
import { disablePreview, publishPreview } from "@/app/(app)/sites/actions";
import { PreviewStats, type Stats } from "@/components/site-editor/preview-stats";
import { formatDate } from "@/lib/dates";

const noop = () => () => {};

export function PreviewPanel({
  siteId,
  code,
  live,
  expiresAt,
  stats,
  ownerReady,
}: {
  siteId: string;
  code: string | null;
  live: boolean;
  expiresAt: string | null;
  stats: Stats;
  /** Nome e WhatsApp do dono preenchidos. */
  ownerReady: boolean;
}) {
  const [days, setDays] = useState(30);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  const url = `${origin}/p/${code}`;

  const run = (action: () => Promise<{ ok: boolean; message?: string }>) =>
    startTransition(async () => {
      const result = await action();
      setMessage(result.ok ? "" : (result.message ?? "Não deu certo."));
    });

  return (
    <section className="card space-y-3" aria-label="Link de prévia">
      <h2 className="text-lg font-bold">Link de prévia</h2>
      {!ownerReady ? (
        <p className="rounded-xl bg-signal-soft p-3">
          A prévia mostra seu nome e abre o seu WhatsApp. Preencha os dois em{" "}
          <Link href="/configuracoes" className="font-semibold underline">Ajustes</Link>.
        </p>
      ) : (
        <>
          {live && code ? (
            <>
              <p className="break-all rounded-xl bg-brand-soft p-3 font-medium">{url}</p>
              <p className="text-sm text-muted">No ar até {expiresAt && formatDate(expiresAt)}.</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    navigator.clipboard.writeText(url).then(
                      () => setMessage("Link copiado."),
                      () => setMessage("Não deu para copiar. Selecione o link."),
                    )
                  }
                >
                  <Copy aria-hidden className="size-4" /> Copiar link
                </button>
                <a href={url} target="_blank" rel="noreferrer" className="btn-secondary">
                  <ExternalLink aria-hidden className="size-4" /> Abrir
                </a>
                <button type="button" className="btn-secondary" disabled={pending} onClick={() => run(() => disablePreview(siteId))}>
                  Desativar
                </button>
              </div>
              <p className="text-sm text-muted">Suas visitas não contam enquanto você está logado.</p>
            </>
          ) : (
            <p className="text-muted">
              {code ? "O link está desligado ou vencido." : "O site ainda não tem link."} Salve o site
              antes de publicar.
            </p>
          )}
          <div className="flex flex-wrap items-end gap-2">
            <label className="space-y-1">
              <span className="block text-sm font-medium">Validade em dias</span>
              <input type="number" className="input !w-28" min={1} max={365} value={days} onChange={(e) => setDays(Number(e.target.value))} />
            </label>
            <button type="button" className={live ? "btn-secondary" : "btn"} disabled={pending} onClick={() => run(() => publishPreview(siteId, days))}>
              {live ? "Atualizar validade" : "Publicar prévia"}
            </button>
          </div>
        </>
      )}
      {message && <p role="status" className="font-medium">{message}</p>}
      {code && <PreviewStats stats={stats} />}
    </section>
  );
}
