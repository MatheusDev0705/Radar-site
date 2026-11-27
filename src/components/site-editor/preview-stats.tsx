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
    <dl aria-label="Contador da prévia" className="grid grid-cols-2 gap-2">
      {items.map(([label, value]) => (
        <div key={label} className="rounded-xl bg-paper p-3">
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="text-xl font-bold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
