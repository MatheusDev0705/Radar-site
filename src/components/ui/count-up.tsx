"use client";

import { useEffect, useRef } from "react";
import { formatBRL } from "@/lib/money";

const DURATION = 900;

/** Valor em reais que sobe até o total. O servidor já entrega o número final. */
export function CountUpBRL({ cents }: { cents: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    // Altera o próprio nó de texto, para o React continuar dono dele.
    const node = ref.current?.firstChild;
    if (!node || cents <= 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const done = Math.min((now - start) / DURATION, 1);
      const eased = 1 - (1 - done) ** 3;
      node.nodeValue = formatBRL(Math.round(cents * eased));
      if (done < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      node.nodeValue = formatBRL(cents);
    };
  }, [cents]);

  return <span ref={ref}>{formatBRL(cents)}</span>;
}
