import { Echoes, Scope } from "@/components/radar/scope";

/** Aparece na hora do toque, enquanto a tela seguinte busca os dados. */
export default function Loading() {
  return (
    <div className="appear-late flex flex-col items-center gap-5 py-20">
      <Scope className="w-28">
        <Echoes points={[[68, 32], [32, 66]]} />
      </Scope>
      <p role="status" className="font-display text-lg font-semibold text-muted">Carregando…</p>
    </div>
  );
}
