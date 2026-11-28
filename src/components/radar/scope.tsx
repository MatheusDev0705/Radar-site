/** A tela do radar: anéis, eixos e varredura. Os pontos vêm como filhos. */
export function Scope({ className = "", children }: { className?: string; children?: React.ReactNode }) {
  return (
    <div className={`scope bg-scope ${className}`}>
      <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 size-full text-scope-line">
        <g fill="none" stroke="currentColor" strokeWidth="0.5">
          {[49.5, 36, 22.5, 9].map((r) => (
            <circle key={r} cx="50" cy="50" r={r} />
          ))}
          <path d="M50 0.5V99.5M0.5 50H99.5" />
          <path d="M15 15 85 85M85 15 15 85" strokeDasharray="1 2.5" />
        </g>
        <circle cx="50" cy="50" r="1.6" className="fill-scope-light" />
      </svg>
      <div aria-hidden className="scope-sweep" />
      {children}
    </div>
  );
}
