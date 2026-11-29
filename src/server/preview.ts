import "server-only";
import { createHash } from "node:crypto";
import { clientAddress, createLimiter } from "@/lib/security";
import { FORM_SCRIPT, TRACK_SCRIPT } from "@/lib/site/html";
import { supabaseEnv } from "@/lib/env";
import { createClient } from "./supabase/server";

export const CODE = /^[0-9a-f]{20}$/;

const perAddress = createLimiter(60, 60_000);
// Teto geral, porque o endereço informado pode ser falsificado.
const overall = createLimiter(600, 60_000);

/** Segura uma enxurrada de acessos às páginas públicas antes de consultar o banco. */
export function allowPublic(kind: "page" | "event", headers: Headers): boolean {
  return perAddress.take(`${kind}|${clientAddress(headers)}`) && overall.take(kind);
}

/** Id do usuário logado neste navegador, ou null. */
export async function visitorUserId(): Promise<string | null> {
  if (!supabaseEnv()) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims.sub ?? null;
}

const hash = (script: string) => `'sha256-${createHash("sha256").update(script).digest("base64")}'`;

/** Só os dois scripts do próprio sistema podem rodar na página pública. */
export const PREVIEW_CSP = [
  "default-src 'none'",
  `script-src ${hash(FORM_SCRIPT)} ${hash(TRACK_SCRIPT)}`,
  "style-src 'unsafe-inline' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com",
  "img-src 'self' data: https:" +
    // No computador, o armazenamento local pode estar em http.
    (supabaseEnv()?.url.startsWith("http://") ? ` ${new URL(supabaseEnv()!.url).origin}` : ""),
  "frame-src https://www.openstreetmap.org",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'self'",
].join("; ");

/**
 * Identificador anônimo do dia: muda quando o sal muda e não permite voltar ao
 * IP. O IP é usado só neste cálculo e não é gravado.
 */
export function dailyVisitor(salt: string, headers: Headers): string {
  const ip = headers.get("x-forwarded-for")?.split(",")[0].trim() ?? headers.get("x-real-ip") ?? "";
  return createHash("sha256")
    .update(`${salt}|${ip}|${headers.get("user-agent") ?? ""}`)
    .digest("hex")
    .slice(0, 32);
}
