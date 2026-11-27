"use client";

import { MapPin } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Business } from "@/lib/business";
import { GEOCODE_PER_VIEW } from "@/lib/geocode";
import { locate, needsLocation } from "@/lib/geocode-client";

/**
 * Localiza no mapa poucas empresas por vez: algumas ao abrir e mais quando
 * você pede. O serviço público não aceita consultas em massa.
 */
export function LocateMore({
  businesses,
  onUpdate,
}: {
  businesses: Business[];
  onUpdate: (business: Business) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const controller = useRef<AbortController | null>(null);
  const latest = useRef({ businesses, onUpdate });
  useEffect(() => {
    latest.current = { businesses, onUpdate };
  });

  const missing = businesses.filter(needsLocation).length;

  const run = useCallback(async () => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    const batch = latest.current.businesses.filter(needsLocation).slice(0, GEOCODE_PER_VIEW);
    if (batch.length === 0) return;
    setBusy(true);
    setMessage("");
    try {
      for (const business of batch) {
        const result = await locate(business.id, current.signal);
        if (result.status === "daily") {
          setMessage("O limite de localizações de hoje acabou. Volte amanhã.");
          break;
        }
        if (result.status === "wait") continue;
        latest.current.onUpdate({
          ...business,
          ...(result.status === "found" && { lat: result.lat, lon: result.lon }),
          geocoded_at: new Date().toISOString(),
        });
      }
    } catch (error) {
      if (!current.signal.aborted) setMessage((error as Error).message);
    }
    if (!current.signal.aborted) setBusy(false);
  }, []);

  // Um primeiro lote quando o mapa abre.
  useEffect(() => {
    const timer = setTimeout(() => void run(), 300);
    return () => {
      clearTimeout(timer);
      controller.current?.abort();
    };
  }, [run]);

  if (missing === 0 && !message) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {missing > 0 && (
        <button type="button" className="btn-secondary text-sm" disabled={busy} onClick={() => void run()}>
          <MapPin aria-hidden className="size-4" />
          {busy ? "Localizando…" : `Localizar mais ${Math.min(missing, GEOCODE_PER_VIEW)} no mapa`}
        </button>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
