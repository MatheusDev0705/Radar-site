"use client";

import { Monitor, Smartphone } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

const SIZES = {
  phone: { width: 390, height: 760, label: "Celular", icon: Smartphone },
  desktop: { width: 1280, height: 820, label: "Computador", icon: Monitor },
} as const;

/** Pré-visualização ao vivo, isolada do restante do sistema. */
export function PreviewFrame({ html }: { html: string }) {
  const [device, setDevice] = useState<keyof typeof SIZES>("phone");
  const [shown, setShown] = useState(html);
  const [available, setAvailable] = useState(390);

  // Espera uma pausa na digitação para não piscar a cada letra.
  useEffect(() => {
    const timer = setTimeout(() => setShown(html), 350);
    return () => clearTimeout(timer);
  }, [html]);

  const measure = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setAvailable(entry.contentRect.width));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const { width, height } = SIZES[device];
  const scale = Math.min(1, available / width);

  return (
    <div className="space-y-2">
      <div className="flex gap-2" role="group" aria-label="Tamanho da pré-visualização">
        {(Object.keys(SIZES) as (keyof typeof SIZES)[]).map((key) => {
          const { label, icon: Icon } = SIZES[key];
          return (
            <button
              key={key}
              type="button"
              aria-pressed={device === key}
              className={device === key ? "btn flex-1 text-sm" : "btn-secondary flex-1 text-sm"}
              onClick={() => setDevice(key)}
            >
              <Icon aria-hidden className="size-4" /> {label}
            </button>
          );
        })}
      </div>
      <div ref={measure} className="w-full overflow-hidden">
        <div className="mx-auto overflow-hidden rounded-xl border border-line bg-white" style={{ width: width * scale, height: height * scale }}>
          <iframe
            title="Pré-visualização do site"
            // Sem allow-same-origin: o site não enxerga a sessão do sistema.
            sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
            srcDoc={shown}
            style={{ width, height, border: 0, transform: `scale(${scale})`, transformOrigin: "top left" }}
          />
        </div>
      </div>
    </div>
  );
}
