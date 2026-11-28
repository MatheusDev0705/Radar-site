import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { DashData, DashLead } from "@/lib/dashboard";
import { MAX_BLIPS, radarBlips } from "@/lib/radar";
import { contrast } from "@/lib/site/styles";

const css = readFileSync("src/app/globals.css", "utf8");
const tokens = (block: string) =>
  Object.fromEntries(
    [...block.matchAll(/--color-([a-z-]+):\s*(#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]),
  );
const light = tokens(css.slice(css.indexOf("@theme {"), css.indexOf("\n}", css.indexOf("@theme {"))));
const darkStart = css.indexOf(':root[data-theme="dark"] {');
const dark = { ...light, ...tokens(css.slice(darkStart, css.indexOf("\n}", darkStart))) };

/** Pares de texto e fundo usados nas telas. */
const PAIRS = [
  ["ink", "paper"], ["ink", "surface"], ["ink", "brand-soft"], ["ink", "signal-soft"],
  ["muted", "paper"], ["muted", "surface"], ["brand", "surface"], ["brand", "brand-soft"],
  ["on-brand", "brand"], ["on-signal", "signal"], ["danger", "surface"], ["danger", "danger-soft"],
  ["scope-text", "scope"],
];

describe.each([["claro", light], ["noturno", dark]] as const)("tema %s", (_name, theme) => {
  it.each(PAIRS)("texto %s sobre %s é legível", (text, background) => {
    expect(contrast(theme[text], theme[background])).toBeGreaterThanOrEqual(4.5);
  });
});

describe("pontos do radar", () => {
  const lead = (id: string, status: DashLead["status"] = "novo") => ({ id, name: id, status }) as DashLead;
  const data = { leads: [lead("a"), lead("b", "fechado"), lead("c")], events: [], preview: [] } as DashData;

  it("põe primeiro quem espera por você e ignora encerrados", () => {
    const blips = radarBlips(data, new Map([["c", "Follow-up para fazer"]]));
    expect(blips.map((b) => [b.id, b.hot])).toEqual([["c", true], ["a", false]]);
    expect(blips[0].reason).toBe("Follow-up para fazer");
  });

  it("fica dentro da tela e tem um limite", () => {
    const many = { ...data, leads: Array.from({ length: 60 }, (_, i) => lead(`lead-${i}`)) };
    const blips = radarBlips(many, new Map());
    expect(blips).toHaveLength(MAX_BLIPS);
    for (const b of blips) expect(Math.hypot(b.x - 50, b.y - 50)).toBeLessThanOrEqual(43);
    expect(radarBlips(many, new Map())).toEqual(blips);
  });
});
