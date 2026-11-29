const RINGS = [45, 34, 22.5, 11];

/** Marcas de grau na borda, a cada 10; as de 30 são mais longas. */
const TICKS = Array.from({ length: 36 }, (_, i) => {
  const radians = (i * 10 * Math.PI) / 180;
  const point = (r: number) => `${(50 + r * Math.sin(radians)).toFixed(2)} ${(50 - r * Math.cos(radians)).toFixed(2)}`;
  return `M${point(i % 3 === 0 ? 45.6 : 47.2)}L${point(49)}`;
}).join("");

/** A tela do radar: graduação, anéis, eixos e varredura. Os pontos vêm como filhos. */
export function Scope({ className = "", children }: { className?: string; children?: React.ReactNode }) {
  return (
    <div className={`scope ${className}`}>
      <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 size-full text-scope-line">
        <g fill="none" stroke="currentColor" strokeWidth="0.45">
          <path d={TICKS} />
          {RINGS.map((r, i) => (
            <circle
              key={r}
              className="scope-ring"
              // De dentro para fora.
              style={{ animationDelay: `${(RINGS.length - 1 - i) * 0.12}s` }}
              pathLength={1}
              cx="50"
              cy="50"
              r={r}
              transform="rotate(-90 50 50)"
            />
          ))}
          <path d="M50 5V95M5 50H95" />
          <path d="M18.2 18.2 81.8 81.8M81.8 18.2 18.2 81.8" strokeDasharray="0.8 2.6" />
        </g>
        <circle cx="50" cy="50" r="1.6" className="fill-scope-light" />
      </svg>
      <div aria-hidden className="scope-sweep" />
      {children}
    </div>
  );
}

/** Sinais soltos, que acendem quando a varredura passa. Só decoração. */
export function Echoes({ points }: { points: [x: number, y: number][] }) {
  return points.map(([x, y]) => {
    // Ângulo a partir do topo, no sentido horário, em fração de volta.
    const turn = (Math.atan2(x - 50, 50 - y) / (2 * Math.PI) + 1) % 1;
    return (
      <span
        key={`${x}-${y}`}
        aria-hidden
        className="absolute -translate-x-1/2 -translate-y-1/2"
        style={{ left: `${x}%`, top: `${y}%` }}
      >
        <span
          className="blip-dot block size-3 rounded-full bg-signal"
          style={{ animationDelay: `calc(var(--sweep) * ${(turn - 1).toFixed(3)})` }}
        />
      </span>
    );
  });
}
