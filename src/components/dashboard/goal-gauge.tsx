const ARC = "M14 100A86 86 0 0 1 186 100";

/** Marcas de 10 em 10%, por fora do arco. */
const TICKS = Array.from({ length: 11 }, (_, i) => {
  const radians = Math.PI * (1 - i / 10);
  const point = (r: number) => `${(100 + r * Math.cos(radians)).toFixed(2)} ${(100 - r * Math.sin(radians)).toFixed(2)}`;
  return `M${point(94)}L${point(i % 5 === 0 ? 100 : 98)}`;
}).join("");

/** Mostrador da meta do mês: arco e ponteiro, como num instrumento. */
export function GoalGauge({ percent }: { percent: number }) {
  const shown = Math.max(0, Math.min(percent, 100));
  return (
    <div
      role="progressbar"
      aria-label="Meta do mês"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={shown}
      className="mx-auto w-full max-w-64"
    >
      <svg aria-hidden viewBox="-2 -2 204 112" className="w-full">
        <path d={TICKS} fill="none" strokeWidth="1.4" strokeLinecap="round" className="stroke-muted" />
        <path d={ARC} fill="none" strokeWidth="14" strokeLinecap="round" className="stroke-brand-soft" />
        {shown > 0 && (
          <path
            d={ARC}
            fill="none"
            strokeWidth="14"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={`${shown} 200`}
            className="gauge-fill stroke-brand"
          />
        )}
        <g className="gauge-needle" style={{ "--angle": `${shown * 1.8 - 90}deg` } as React.CSSProperties}>
          <path d="M97.5 100 100 24l2.5 76z" className="fill-signal" />
        </g>
        <circle cx="100" cy="100" r="7" className="fill-surface stroke-signal" strokeWidth="3" />
      </svg>
    </div>
  );
}
