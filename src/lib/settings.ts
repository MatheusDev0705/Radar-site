import { z } from "./zod";
import { parseBRL } from "./money";
import { normalizePhone } from "./phone";

export const DEFAULT_OVERPASS_URL = "https://overpass-api.de/api/interpreter";

const money = z.string().transform((value, ctx) => {
  const cents = parseBRL(value);
  if (cents === null || cents > 2_000_000_000) {
    ctx.addIssue({ code: "custom", message: "Digite um valor em reais, como 1.500,00." });
    return z.NEVER;
  }
  return cents;
});

const integer = (min: number, max: number) =>
  z.coerce
    .number({ message: "Digite um número." })
    .int("Use um número inteiro.")
    .min(min, `O mínimo é ${min}.`)
    .max(max, `O máximo é ${max}.`);

const whatsapp = z.string().transform((value, ctx) => {
  if (value.trim() === "") return "";
  const phone = normalizePhone(value);
  if (!phone?.isMobile) {
    ctx.addIssue({ code: "custom", message: "Digite um celular com DDD, como (21) 98765-4321." });
    return z.NEVER;
  }
  return phone.national;
});

const httpsUrl = z
  .string()
  .trim()
  .url("Digite um endereço completo, começando com https://.")
  .startsWith("https://", "O endereço precisa começar com https://.")
  .max(300);

const checkbox = z
  .string()
  .optional()
  .transform((value) => value === "on");

export const settingsSchema = z.object({
  display_name: z.string().trim().max(60, "Use até 60 caracteres."),
  whatsapp,
  signature: z.string().trim().max(200, "Use até 200 caracteres."),
  default_setup_price_cents: money,
  default_monthly_price_cents: money,
  monthly_goal_cents: money,
  daily_message_limit: integer(1, 500),
  response_alert_hours: integer(1, 720),
  followup_days: integer(4, 7),
  source_osm_enabled: checkbox,
  source_cnpj_enabled: checkbox,
  overpass_url: httpsUrl,
  overpass_timeout_seconds: integer(10, 180),
  source_google_enabled: checkbox,
  google_daily_limit: integer(0, 10_000),
});

export type Settings = z.output<typeof settingsSchema>;

export const DEFAULT_SETTINGS: Settings = {
  display_name: "",
  whatsapp: "",
  signature: "",
  default_setup_price_cents: 0,
  default_monthly_price_cents: 0,
  monthly_goal_cents: 0,
  daily_message_limit: 20,
  response_alert_hours: 24,
  followup_days: 5,
  source_osm_enabled: true,
  source_cnpj_enabled: false,
  overpass_url: DEFAULT_OVERPASS_URL,
  overpass_timeout_seconds: 60,
  source_google_enabled: false,
  google_daily_limit: 30,
};

/** Primeiro erro de cada campo, para mostrar no formulário. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "");
    errors[key] ??= issue.message;
  }
  return errors;
}
