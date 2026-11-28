import { Readable } from "node:stream";
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import aliases from "@data/municipios-receita.json";
import { cnpjCandidate, type CnpjRecord } from "@/lib/cnpj/candidate";
import { matchCnae } from "@/lib/cnpj/match";
import {
  COMPANY_FIELDS,
  ESTABLISHMENT_FIELDS,
  cleanEmail,
  cleanName,
  matchCities,
  parseEstablishment,
  splitLine,
} from "@/lib/cnpj/parse";
import { planIngest } from "@/lib/ingest";
import { records } from "../../scripts/cnpj/files";
import type { Options } from "../../scripts/cnpj/options";
import { buildRows } from "../../scripts/cnpj/pipeline";
import { NICHES, business } from "./factory";

// CPF fictício com dígitos verificadores válidos.
const CPF = "52998224725";

describe("nomes sem CPF", () => {
  it.each([
    [`JOAO DA SILVA ${CPF}`, "JOAO DA SILVA"],
    [`JOAO DA SILVA - 529.982.247-25`, "JOAO DA SILVA"],
    [`JOAO DA SILVA ${"1".repeat(11)}`, "JOAO DA SILVA"],
    [`JOAO ${CPF} OFICINA`, "JOAO OFICINA"],
    [`12.345.678 JOAO DA SILVA`, "JOAO DA SILVA"],
    [`MARIA SOUZA CPF: ${CPF}`, "MARIA SOUZA"],
    ["MECANICA 2000 LTDA", "MECANICA 2000 LTDA"],
  ])("%s", (raw, clean) => expect(cleanName(raw)).toBe(clean));

  it("descarta e-mail com CPF dentro", () => {
    expect(cleanEmail(`joao${CPF}@gmail.com`)).toBeNull();
    expect(cleanEmail("CONTATO@LOJA.COM.BR")).toBe("contato@loja.com.br");
    expect(cleanEmail("semarroba")).toBeNull();
  });
});

/** Linha no formato da Receita (30 colunas). */
function line(values: Partial<Record<number, string>>) {
  const fields = Array<string>(ESTABLISHMENT_FIELDS).fill("");
  for (const [index, value] of Object.entries(values)) fields[Number(index)] = value!;
  return `"${fields.join('";"')}"`;
}

const establishment = (root: string, changes: Partial<Record<number, string>> = {}) =>
  line({
    0: root, 1: "0001", 2: "99", 3: "1", 5: "02", 10: "20250310", 11: "4520001",
    13: "RUA", 14: "DAS FLORES", 15: "10", 17: "PILARES", 18: "20750000", 19: "RJ", 20: "6001",
    21: "21", 22: `9${root.slice(-7)}`,
    ...changes,
  });

describe("leitura dos arquivos", () => {
  it("tira o caractere nulo, que o banco recusa", () => {
    expect(splitLine('"a\u0000b";"c"', 2)).toEqual(["ab", "c"]);
  });

  it("interpreta um estabelecimento pelas posições oficiais", () => {
    const fields = splitLine(
      establishment("12ABC345", { 4: "OFICINA ÁGIL", 12: "4520003,4520005", 22: "87654321", 27: "A@B.COM.BR" }),
      ESTABLISHMENT_FIELDS,
    )!;
    expect(parseEstablishment(fields)).toMatchObject({
      cnpj: "12ABC345000199",
      active: true,
      openedOn: "2025-03-10",
      secondaryCnaes: ["4520003", "4520005"],
      street: "RUA DAS FLORES",
      phones: ["2187654321"],
      email: "a@b.com.br",
    });
  });

  it("lê o zip em latin1, mesmo em pedaços e com quebra de linha no campo", async () => {
    const text = `${establishment("11111111", { 4: "AÇAÍ DO ZÉ" })}\n${establishment("22222222", { 16: "LOJA\nFUNDOS" })}\n`;
    const zip = Buffer.from(zipSync({ "X.ESTABELE": [new Uint8Array(Buffer.from(text, "latin1")), { level: 6 }] }));
    const pieces = Array.from({ length: Math.ceil(zip.length / 7) }, (_, i) => zip.subarray(i * 7, i * 7 + 7));
    const read: string[][] = [];
    for await (const record of records(Readable.from(pieces), ESTABLISHMENT_FIELDS)) read.push(record);
    expect(read).toHaveLength(2);
    expect(read[0][4]).toBe("AÇAÍ DO ZÉ");
    expect(read[1][16]).toBe("LOJA FUNDOS");
    expect(strToU8("a")).toHaveLength(1);
  });

  it("recusa arquivo que não é zip", async () => {
    const read = async () => {
      for await (const record of records(Readable.from([Buffer.alloc(100)]), 2)) void record;
    };
    await expect(read()).rejects.toThrow(/zip/);
  });

  it("casa municípios por nome e UF, com os apelidos conhecidos", () => {
    const result = matchCities(
      [
        { rfCode: "5875", name: "PARATI", uf: "RJ" },
        { rfCode: "1", name: "SAO JOAO D'ALIANCA", uf: "GO" },
        { rfCode: "2", name: "CIDADE QUE NAO EXISTE", uf: "RJ" },
      ],
      [
        { ibge_code: 3303807, name: "Paraty", uf: "RJ" },
        { ibge_code: 5220009, name: "São João d'Aliança", uf: "GO" },
      ],
      aliases.aliases,
    );
    expect([...result.codes]).toEqual([["5875", 3303807], ["1", 5220009]]);
    expect(result.unmatched.map((c) => c.rfCode)).toEqual(["2"]);
  });
});

describe("nicho pelo CNAE", () => {
  it("separa quem usa o mesmo código pelo nome", () => {
    expect(matchCnae(["9602501"], "Barbearia do Léo", NICHES)).toEqual(["barbearia"]);
    expect(matchCnae(["9602501"], "Studio Maria", NICHES)).toEqual(["salao-de-beleza"]);
    expect(matchCnae(["8299799"], "Serviços Gerais", NICHES)).toEqual([]);
    expect(matchCnae(["8299799"], "Despachante Rio", NICHES)).toEqual(["despachante"]);
    expect(matchCnae(["4520001", "4520003"], "X", NICHES)).toEqual(["oficina-mecanica", "auto-eletrica"]);
  });
});

describe("carga", () => {
  const config: Options = { states: ["RJ"], years: 5, secondary: false, month: null, folder: "" };
  const parse = (lines: string[], fields: number) =>
    async function* () {
      for (const item of lines) yield splitLine(item, fields)!;
    };

  const accountant = { 21: "21", 22: "999990000", 27: "contador@escritorio.com.br" };
  const establishments = [
    establishment("00000001", { 4: "OFICINA BOA" }),
    establishment("00000002", accountant),
    establishment("00000003", { 5: "08" }), // baixada
    establishment("00000004", { 19: "SP", 20: "7107" }),
    establishment("00000005", { 10: "20100101" }), // antiga
    establishment("00000006", { 11: "6201501" }), // fora do catálogo
    establishment("00000007", { 4: "REDE RAPIDA" }),
    establishment("00000007", { 1: "0002", 10: "20100101" }),
    establishment("00000007", { 1: "0003", 11: "6201501" }),
    // Quatro outras empresas, de fora do filtro, com o mesmo contato.
    ...[11, 12, 13, 14].map((n) => establishment(`000000${n}`, { ...accountant, 11: "6201501" })),
    establishment("00000021", { 4: "OFICINA BOA", 11: "6201501" }),
    establishment("00000022", { 4: "Oficina Boa", 11: "6201501" }),
  ];
  const company = (root: string, name: string) => `"${root}";"${name}";"2135";"50";"0,00";"01";""`;

  const load = () =>
    buildRows(
      {
        establishments: parse(establishments, ESTABLISHMENT_FIELDS),
        companies: parse(
          [company("00000001", "JOSE LTDA"), company("00000002", `JOSE DA SILVA ${CPF}`), company("00000007", "REDE LTDA")],
          COMPANY_FIELDS,
        ),
        cities: parse(['"6001";"RIO DE JANEIRO"', '"7107";"SAO PAULO"'], 2),
      },
      config,
      [{ ibge_code: 3304557, name: "Rio de Janeiro", uf: "RJ" }],
      {},
      "2026-11",
    );

  it("filtra, limpa os nomes e marca contador e rede", async () => {
    const { rows, unmatched } = await load();
    expect(unmatched).toEqual([]);
    expect(rows.map((r) => r.cnpj)).toEqual(["00000001000199", "00000002000199", "00000007000199"]);
    const [good, mei, chain] = rows;
    expect(good).toMatchObject({
      name: "Oficina Boa",
      legal_name: "Jose Ltda",
      ibge_code: 3304557,
      niche_slugs: ["oficina-mecanica"],
      accountant_phones: [],
      name_companies: 3,
      root_branches: 1,
    });
    expect(mei).toMatchObject({
      name: "Jose da Silva",
      accountant_phones: ["21999990000"],
      accountant_email: true,
    });
    expect(chain.root_branches).toBe(3);
    expect(JSON.stringify(rows)).not.toContain(CPF);
  });

  it("vira empresa com contador escondido, rede marcada e unida ao OpenStreetMap", async () => {
    const { rows } = await load();
    const candidates = rows.map((r) => cnpjCandidate(r as unknown as CnpjRecord));
    const stored = business({
      name: "Oficina Boa OSM",
      lat: -22.8,
      phones: [{ national: "21990000001", is_mobile: true, inferred: false, accountant: false }],
    });
    const saved = planIngest(candidates, [stored], {
      ibgeCode: 3304557,
      wantedNiches: ["oficina-mecanica"],
      neighborhoods: [],
      chainReason: () => null,
      hash: (v) => v,
      newId: (() => { let n = 0; return () => `n${++n}`; })(),
    });
    const [merged, mei, chain] = saved;
    // Mesmo telefone do registro do OpenStreetMap.
    expect(merged).toMatchObject({ id: stored.id, cnpj: "00000001000199", sources: ["cnpj", "osm"] });
    expect(merged.is_chain).toBe(true);
    expect(mei.phones[0]).toMatchObject({ national: "21999990000", accountant: true });
    expect(mei.email_accountant).toBe(true);
    // O domínio do contador não conta como possível site.
    expect(mei.site_class).toBe("none");
    expect(mei.score_parts.map((p) => p.label)).toContain("Telefone provável de contador");
    expect(chain.chain_reason).toContain("3 estabelecimentos");
  });
});
