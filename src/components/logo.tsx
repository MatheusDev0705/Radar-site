export function Logo() {
  return (
    <span className="flex items-center gap-2 text-xl font-bold tracking-tight">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.svg" alt="" width={32} height={32} />
      Radar
    </span>
  );
}
