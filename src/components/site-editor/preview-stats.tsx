import { formatDateTime } from "@/lib/dates";

export interface Stats {
  visits: number;
  visitors: number;
  last_visit: string | null;
  clicks: number;
}

export function PreviewStats({ stats }: { stats: Stats }) {
  const items = [
    ["Visitas", stats.visits],
    ["Visitantes", stats.visitors],
    ["Cliques em “Quero esse site”", stats.clicks],
    ["Última visita", stats.last_visit ? formatDateTime(stats.last_visit) : "nenhuma"],
  ] as const;
  return (
    <dl aria-label="Contador da prévia" className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-line">
      {items.map(([label, value]) => (
        <div key={label} className="flex flex-col-reverse justify-end gap-1 bg-paper p-4">
          <dt className="text-sm text-muted">{label}</dt>
          {/* Datas são mais longas que contagens. */}
          <dd className={`font-display font-bold tabular-nums ${typeof value === "number" ? "text-4xl" : "text-lg"}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
