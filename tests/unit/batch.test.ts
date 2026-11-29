import { describe, expect, it } from "vitest";
import { batchBySize } from "@/lib/batch";

const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).byteLength;

describe("lotes de envio", () => {
  it("respeita a quantidade máxima e mantém a ordem", () => {
    expect(batchBySize([1, 2, 3, 4, 5], 2, 1000)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it("fecha o lote antes de passar do tamanho máximo, contando acentos em bytes", () => {
    const items = Array.from({ length: 10 }, () => "ç".repeat(40));
    const batches = batchBySize(items, 100, 200);
    expect(batches.flat()).toEqual(items);
    expect(batches.length).toBeGreaterThan(1);
    for (const batch of batches) expect(bytes(batch)).toBeLessThanOrEqual(200);
  });

  it("um item maior que o limite vai sozinho, sem lote vazio", () => {
    const big = "a".repeat(50);
    expect(batchBySize(["x", big, "y"], 10, 20)).toEqual([["x"], [big], ["y"]]);
  });

  it("lista vazia não gera envio", () => {
    expect(batchBySize([], 10, 100)).toEqual([]);
  });
});
