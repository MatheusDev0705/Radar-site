import { describe, expect, it } from "vitest";
import { parseMunicipalities } from "@/lib/ibge";
import { parseBRL } from "@/lib/money";
import { DEFAULT_SETTINGS, fieldErrors, settingsSchema } from "@/lib/settings";

describe("parseBRL", () => {
  it.each([
    ["", 0],
    ["1500", 150000],
    ["1.500", 150000],
    ["R$ 1.500,90", 150090],
    ["99,9", 9990],
    ["99.90", 9990],
  ])("%j → %d centavos", (input, cents) => {
    expect(parseBRL(input)).toBe(cents);
  });

  it.each(["abc", "-10", "1,500.00", "10,999"])("recusa %j", (input) => {
    expect(parseBRL(input)).toBeNull();
  });
});

describe("parseMunicipalities", () => {
  it("lê município mesmo com microrregião nula e tira os acentos", () => {
    const rows = parseMunicipalities([
      {
        id: 5101837,
        nome: "Boa Esperança do Norte",
        microrregiao: null,
        "regiao-imediata": {
          "regiao-intermediaria": { UF: { sigla: "MT", regiao: { nome: "Centro-Oeste" } } },
        },
      },
    ]);
    expect(rows[0]).toEqual({
      ibge_code: 5101837,
      name: "Boa Esperança do Norte",
      search_name: "boa esperanca do norte",
      uf: "MT",
      region: "Centro-Oeste",
    });
  });
});

describe("settingsSchema", () => {
  const form = {
    display_name: " Carlos ",
    whatsapp: "+55 (21) 98765-4321",
    signature: "",
    default_setup_price_cents: "800",
    default_monthly_price_cents: "99,90",
    monthly_goal_cents: "5.000,00",
    daily_message_limit: "20",
    response_alert_hours: "24",
    followup_days: "5",
    source_osm_enabled: "on",
    overpass_url: DEFAULT_SETTINGS.overpass_url,
    overpass_timeout_seconds: "60",
    google_daily_limit: "0",
  };

  it("converte o formulário", () => {
    const data = settingsSchema.parse(form);
    expect(data).toMatchObject({
      display_name: "Carlos",
      whatsapp: "21987654321",
      default_monthly_price_cents: 9990,
      monthly_goal_cents: 500000,
      source_osm_enabled: true,
    });
  });

  it("explica o erro de cada campo", () => {
    const result = settingsSchema.safeParse({
      ...form,
      whatsapp: "(21) 2591-1234",
      overpass_url: "http://inseguro.test",
      daily_message_limit: "0",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(Object.keys(fieldErrors(result.error)).sort()).toEqual([
        "daily_message_limit",
        "overpass_url",
        "whatsapp",
      ]);
    }
  });
});
