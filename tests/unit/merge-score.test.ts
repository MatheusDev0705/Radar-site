import { describe, expect, it } from "vitest";
import type { Business } from "@/lib/business";
import { similarNames } from "@/lib/dedupe";
import { planIngest, type IngestContext } from "@/lib/ingest";
import { toCandidate } from "@/lib/osm-candidate";
import { scoreBusiness } from "@/lib/score";
import { NICHES, business, node } from "./factory";

let ids = 0;
const context: IngestContext = {
  ibgeCode: 3304557,
  wantedNiches: ["oficina-mecanica", "auto-eletrica"],
  neighborhoods: [
    { id: 1, name: "Méier", geometry: [[[[-43.3, -22.95], [-43.2, -22.95], [-43.2, -22.85], [-43.3, -22.85], [-43.3, -22.95]]]] },
  ],
  chainReason: () => null,
  hash: (v) => `h:${v}`,
  newId: () => `novo-${++ids}`,
};

const plan = (elements: ReturnType<typeof node>[], stored: Business[] = []) =>
  planIngest(elements.map((e) => toCandidate(e, NICHES)!).filter(Boolean), stored, context);

const shop = (name: string, extra: Record<string, string> = {}, position = {}) =>
  node({ shop: "car_repair", name, ...extra }, position);

describe("nomes parecidos", () => {
  it.each([
    ["Auto Mecânica Silva LTDA", "auto mecanica silva"],
    ["MF Garage", "MFGARAGE"],
    ["Oficina Manuelzinho ME", "Oficina Manoelzinho"],
  ])("%s ≈ %s", (a, b) => expect(similarNames(a, b)).toBe(true));

  it.each([
    ["Auto Mecânica Silva", "Auto Mecânica Souza"],
    ["Oficina do Zé", "Oficina do Bruno"],
    ["LTDA", "ME"],
  ])("%s ≠ %s", (a, b) => expect(similarNames(a, b)).toBe(false));
});

describe("unificação", () => {
  it("junta pelo telefone mesmo com nomes diferentes", () => {
    const rows = plan([
      shop("Oficina A", { phone: "21 98765-4321" }),
      shop("Centro Automotivo A", { mobile: "+55 21 98765-4321", email: "a@gmail.com" }, { lat: -22.8 }),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ email: "a@gmail.com" });
    expect(rows[0].new_sources).toHaveLength(2);
  });

  it("junta nome parecido a menos de 100 m, mas não longe", () => {
    expect(plan([shop("Mecânica Boa"), shop("Mecanica Boa ME", {}, { lat: -22.8705 })])).toHaveLength(1);
    expect(plan([shop("Mecânica Boa"), shop("Mecanica Boa", {}, { lat: -22.875 })])).toHaveLength(2);
  });

  it("junta pelo CNPJ", () => {
    const stored = business({ cnpj: "12345678000199", phones: [], external_ids: ["cnpj:12345678000199"] });
    const [row] = plan([shop("Outro Nome", { "ref:vatin": "BR12.345.678/0001-99" })], [stored]);
    expect(row.id).toBe(stored.id);
    expect(row.sources).toEqual(["cnpj", "osm"]);
    expect(row.score_parts.map((p) => p.label)).toContain("Aparece em mais de uma fonte");
  });

  it("não junta por telefone de contador", () => {
    const stored = business({
      name: "Empresa do mesmo contador",
      lat: -22.1,
      phones: [{ national: "21987654321", is_mobile: true, inferred: false, accountant: true }],
    });
    const [row] = plan([shop("Oficina Nova", { phone: "21987654321" })], [stored]);
    expect(row.id).not.toBe(stored.id);
  });

  it("atualiza a mesma empresa da mesma origem sem perder dados", () => {
    const stored = business({ id: "salvo", name: "Antigo", external_ids: ["osm:node/5000"], email: "x@gmail.com" });
    const [row] = plan([node({ shop: "car_repair", name: "Nome Novo" }, { id: 5000 })], [stored]);
    expect(row).toMatchObject({ id: "salvo", name: "Nome Novo", email: "x@gmail.com", street: "Rua A" });
  });

  it("mantém o resultado da conferência de domínio", () => {
    const stored = business({
      external_ids: ["osm:node/6000"],
      email: "contato@loja.com.br",
      site_class: "site",
      domain_checked_at: "2026-11-20T00:00:00Z",
    });
    const [row] = plan([node({ shop: "car_repair", name: "Oficina Teste" }, { id: 6000 })], [stored]);
    expect(row.site_class).toBe("site");
    expect(row.domain_checked_at).toBe("2026-11-20T00:00:00Z");
  });

  it("preenche o bairro pelo contorno e gera os hashes", () => {
    const [row] = plan([shop("Oficina B", { phone: "21 2591-1234" }, { lat: -22.9, lon: -43.25 })]);
    expect(row.neighborhood).toBe("Méier");
    expect(row.phones[0].hash).toBe("h:phone:2125911234");
    expect(row.new_sources[0].hash).toBe(`h:osm:${row.new_sources[0].external_id}`);
  });

  it("corrige a grafia do bairro informado", () => {
    const [row] = plan([shop("Oficina C", { "addr:suburb": "Meier" })]);
    expect(row.neighborhood).toBe("Méier");
  });

  it("ignora nichos que a busca não pediu", () => {
    expect(plan([node({ shop: "bakery", name: "Padaria" })])).toEqual([]);
  });
});

describe("pontuação", () => {
  const input = {
    siteClass: "none" as const,
    sources: ["osm" as const],
    phones: [{ national: "21987654321", isMobile: true, inferred: false }],
    openedOn: null,
    street: "Rua A",
    neighborhood: null,
  };

  it("soma e explica", () => {
    const { score, parts } = scoreBusiness(input);
    expect(score).toBe(75);
    expect(parts.map((p) => p.label)).toEqual(["Ponto de partida", "Sem site", "Tem celular"]);
  });

  it("chega a 100 com todos os positivos", () => {
    const all = { ...input, sources: ["osm" as const, "cnpj" as const], openedOn: "2026-01-10" };
    expect(scoreBusiness(all, new Date("2026-11-27")).score).toBe(100);
  });

  it("desconta contador e dados incompletos, sem passar de 0", () => {
    const accountant = { ...input, phones: [{ ...input.phones[0], accountant: true }] };
    expect(scoreBusiness(accountant).score).toBe(25);
    const nothing = { ...input, siteClass: "site" as const, phones: [], street: null };
    expect(scoreBusiness(nothing).score).toBe(0);
  });
});
