"use client";

import { useEffect } from "react";
import type { Business } from "@/lib/business";
import { locate, needsLocation } from "@/lib/geocode-client";

/** Ao abrir a empresa, busca a coordenada que falta. Não mostra nada. */
export function LocateBusiness({ business }: { business: Business }) {
  const { id } = business;
  const missing = needsLocation(business);

  useEffect(() => {
    if (!missing) return;
    const controller = new AbortController();
    // Se falhar, a empresa continua só na lista.
    const timer = setTimeout(() => void locate(id, controller.signal).catch(() => {}), 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [id, missing]);

  return null;
}
