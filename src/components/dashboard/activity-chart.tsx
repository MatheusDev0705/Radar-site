"use client";

import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatDate } from "@/lib/dates";

export interface Day {
  day: string;
  messages: number;
  previews: number;
  visits: number;
}

const SERIES = [
  { key: "messages", label: "Mensagens enviadas" },
  { key: "previews", label: "Prévias criadas" },
  { key: "visits", label: "Visitas nas prévias" },
] as const;

const short = (day: string) => formatDate(day).slice(0, 5);

/** Três gráficos pequenos, um por medida: cada um com a própria escala. */
export function ActivityChart({ days }: { days: Day[] }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-3">
        {SERIES.map((series) => (
          <figure key={series.key} className="min-w-0">
            <figcaption className="flex items-baseline justify-between gap-2">
              <span className="font-semibold">{series.label}</span>
              <span className="text-2xl font-bold">
                {days.reduce((sum, d) => sum + d[series.key], 0)}
              </span>
            </figcaption>
            <div className="h-36">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={days} margin={{ top: 8, right: 0, bottom: 0, left: -28 }}>
                  <XAxis dataKey="day" tickFormatter={short} tickLine={false} fontSize={11} stroke="#51645e" interval="preserveStartEnd" />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} stroke="#51645e" />
                  <Tooltip
                    cursor={{ fill: "#e0efe9" }}
                    labelFormatter={(day) => formatDate(String(day))}
                    formatter={(value) => [String(value), series.label]}
                  />
                  <Bar dataKey={series.key} fill="#00856a" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </figure>
        ))}
      </div>
      <details>
        <summary className="cursor-pointer py-2 font-medium text-brand">Ver em tabela</summary>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                <th scope="col" className="py-1 pr-2">Dia</th>
                <th scope="col" className="py-1 pr-2">Mensagens</th>
                <th scope="col" className="py-1 pr-2">Prévias</th>
                <th scope="col" className="py-1">Visitas</th>
              </tr>
            </thead>
            <tbody>
              {days.map((d) => (
                <tr key={d.day} className="border-t border-line">
                  <th scope="row" className="py-1 pr-2 text-left font-medium">{formatDate(d.day)}</th>
                  <td className="py-1 pr-2">{d.messages}</td>
                  <td className="py-1 pr-2">{d.previews}</td>
                  <td className="py-1">{d.visits}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
