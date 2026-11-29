import "server-only";
import { cache } from "react";
import type { NicheRow } from "@/lib/niche-rows";
import { DEFAULT_SETTINGS, type Settings } from "@/lib/settings";
import { requireUser } from "./auth";

/** Interrompe a tela com um erro quando o banco recusa a consulta. */
export function unwrap<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(error.message);
  return data;
}

/** `cache`: várias partes da mesma tela pedem os ajustes, mas o banco é consultado uma vez. */
export const getSettings = cache(async (): Promise<Settings> => {
  const { supabase, userId } = await requireUser();
  const row = unwrap(
    await supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle(),
  );
  return row ? (row as Settings) : DEFAULT_SETTINGS;
});

/** A conferência no Google aparece só quando ligada e com chave. */
export async function googleAvailable(): Promise<boolean> {
  return Boolean(process.env.GOOGLE_PLACES_API_KEY) && (await getSettings()).source_google_enabled;
}

export const listNiches = cache(async (): Promise<NicheRow[]> => {
  const { supabase } = await requireUser();
  return unwrap(await supabase.from("niches").select("*").order("sort_order")) as NicheRow[];
});

/** Nicho com os ajustes do usuário aplicados por cima do padrão. */
export async function getNiche(slug: string) {
  const { supabase } = await requireUser();
  const [niche, override] = await Promise.all([
    supabase.from("niches").select("*").eq("slug", slug).maybeSingle(),
    supabase.from("niche_overrides").select("*").eq("niche_slug", slug).maybeSingle(),
  ]);
  const base = unwrap(niche) as NicheRow | null;
  if (!base) return null;
  const mine = unwrap(override) as { message_templates: string[] | null; services: string[] | null } | null;
  return {
    ...base,
    message_templates: mine?.message_templates ?? base.message_templates,
    services: mine?.services ?? base.services,
    customized: Boolean(mine),
  };
}
