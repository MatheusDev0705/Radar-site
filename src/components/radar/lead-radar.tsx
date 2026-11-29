"use client";

import Link from "next/link";
import { useState } from "react";
import type { Blip } from "@/lib/radar";
import { Scope } from "./scope";

const TILT = 10;

function tilt(event: React.PointerEvent<HTMLDivElement>) {
  if (event.pointerType !== "mouse") return;
  const box = event.currentTarget.getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width - 0.5;
  const y = (event.clientY - box.top) / box.height - 0.5;
  event.currentTarget.style.setProperty("--tilt-x", `${(-y * TILT).toFixed(2)}deg`);
  event.currentTarget.style.setProperty("--tilt-y", `${(x * TILT).toFixed(2)}deg`);
}

function level(event: React.PointerEvent<HTMLDivElement>) {
  event.currentTarget.style.removeProperty("--tilt-x");
  event.currentTarget.style.removeProperty("--tilt-y");
}

/** Cada ponto é um lead. Toque para ver quem é. */
export function LeadRadar({ blips }: { blips: Blip[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  const blip = blips.find((b) => b.id === selected);

  return (
    <div className="mx-auto w-full max-w-80 space-y-4">
      <div className="tilt rounded-full" onPointerMove={tilt} onPointerLeave={level}>
        <Scope>
          {/* Linha de rumo até o ponto escolhido. */}
          {blip && (
            <svg aria-hidden viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 size-full">
              <line
                key={blip.id}
                className="bearing"
                pathLength={1}
                x1="50"
                y1="50"
                x2={blip.x}
                y2={blip.y}
                stroke="#fff"
                strokeWidth="0.5"
                strokeOpacity="0.7"
              />
            </svg>
          )}
          {blips.map((b) => {
            // A varredura sai do topo: o ângulo diz em que ponto da volta ela passa.
            const turn = b.angle / 360;
            return (
              <button
                key={b.id}
                type="button"
                className="blip absolute flex size-9 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full"
                style={{ left: `${b.x}%`, top: `${b.y}%`, animationDelay: `${(turn * 1.2).toFixed(2)}s` }}
                data-hot={b.hot}
                aria-pressed={selected === b.id}
                aria-label={`Ponto do radar: ${b.name}, ${b.reason}`}
                onClick={() => setSelected(selected === b.id ? null : b.id)}
              >
                <span
                  className={`blip-dot size-3 rounded-full ${b.hot ? "bg-signal" : "bg-scope-light"}`}
                  // Atraso negativo: o ponto já nasce em sincronia com a varredura.
                  style={{ animationDelay: `calc(var(--sweep) * ${(turn - 1).toFixed(3)})` }}
                />
                {selected === b.id && <span aria-hidden className="reticle" />}
              </button>
            );
          })}
        </Scope>
      </div>
      <div aria-live="polite" className="min-h-14 text-center">
        {blip ? (
          <div key={blip.id} className="pop">
            <Link
              href={`/leads/${blip.id}`}
              className="text-lg font-bold underline decoration-signal decoration-2 underline-offset-4"
            >
              {blip.name}
            </Link>
            <p className="text-sm opacity-80">{blip.reason}</p>
          </div>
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
