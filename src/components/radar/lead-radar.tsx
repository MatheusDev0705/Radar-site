"use client";

import Link from "next/link";
import { useState } from "react";
import type { Blip } from "@/lib/radar";
import { Scope } from "./scope";

/** Cada ponto é um lead. Toque para ver quem é. */
export function LeadRadar({ blips }: { blips: Blip[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  const blip = blips.find((b) => b.id === selected);

  return (
    <div className="mx-auto w-full max-w-72 space-y-3">
      <Scope>
        {blips.map((b) => (
          <button
            key={b.id}
            type="button"
            className="blip absolute flex size-9 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full"
            // Cada ponto aparece quando a primeira varredura passa por ele.
            style={{ left: `${b.x}%`, top: `${b.y}%`, animationDelay: `${(b.angle / 360) * 1.6}s` }}
            data-hot={b.hot}
            aria-pressed={selected === b.id}
            aria-label={`Ponto do radar: ${b.name}, ${b.reason}`}
            onClick={() => setSelected(selected === b.id ? null : b.id)}
          >
            <span
              className={`rounded-full ring-2 transition-all ${b.hot ? "bg-signal" : "bg-scope-light"} ${
                selected === b.id ? "size-5 ring-white" : "size-3 ring-scope"
              }`}
            />
          </button>
        ))}
      </Scope>
      <div aria-live="polite" className="min-h-14 text-center">
        {blip ? (
          <>
            <Link href={`/leads/${blip.id}`} className="text-lg font-bold underline underline-offset-4">
              {blip.name}
            </Link>
            <p className="text-sm opacity-80">{blip.reason}</p>
          </>
        ) : (
          <p className="text-sm opacity-80">
            {blips.length > 0
              ? "Toque em um ponto para abrir o lead. Os de cor âmbar esperam por você."
              : "Nenhum sinal ainda. Faça uma busca e adicione empresas aos leads."}
          </p>
        )}
      </div>
    </div>
  );
}
