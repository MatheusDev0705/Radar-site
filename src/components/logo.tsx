/** A mesma figura de app/icon.svg, desenhada aqui para a varredura poder girar. */
export function Logo() {
  return (
    <span className="font-display flex items-center gap-2 text-2xl font-bold tracking-tight">
      <svg aria-hidden viewBox="0 0 32 32" width={32} height={32}>
        <rect width="32" height="32" rx="10" fill="#0f6e5c" />
        <g className="logo-sweep" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round">
          <path d="M8 16a8 8 0 0 1 8-8" />
          <path d="M24 16a8 8 0 1 1-8-8" opacity=".45" />
        </g>
        <circle cx="21.5" cy="10.5" r="3" fill="#f2a93b" />
        <circle cx="16" cy="16" r="2" fill="#fff" />
      </svg>
      Radar
    </span>
  );
}
