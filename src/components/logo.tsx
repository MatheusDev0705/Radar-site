export function Logo() {
  return (
    <span className="font-display flex items-center gap-2 text-2xl font-bold tracking-tight">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.svg" alt="" width={32} height={32} />
      Radar
    </span>
  );
}
