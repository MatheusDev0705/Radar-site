"use server";

import { z } from "zod";
import type { ActionResult } from "@/app/(app)/crm-actions";
import type { Business } from "@/lib/business";
import { FIELD_MASK, PLACES_URL, parsePlaces, searchBody, type GooglePlace } from "@/lib/google";
import { requireUser } from "@/server/auth";
import { unwrap } from "@/server/data";

/** Procura a empresa no Google. O resultado não é guardado. */
export async function checkOnGoogle(
  businessId: string,
): Promise<ActionResult<{ places: GooglePlace[] }>> {
  const { supabase } = await requireUser();
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return { ok: false, message: "Falta GOOGLE_PLACES_API_KEY no servidor." };

  const business = unwrap(
    await supabase.rpc("get_business", { p_id: z.uuid().parse(businessId) }),
  ) as Business | null;
  if (!business) return { ok: false, message: "Empresa não encontrada." };

  const allowed = unwrap(await supabase.rpc("take_google_quota")) as boolean;
  if (!allowed) {
    return { ok: false, message: "Limite de hoje atingido, ou a fonte Google está desligada." };
  }

  try {
    const response = await fetch(process.env.GOOGLE_PLACES_URL || PLACES_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": key,
        "x-goog-fieldmask": FIELD_MASK,
      },
      body: JSON.stringify(
        searchBody([business.name, business.neighborhood, business.city_name, business.uf]),
      ),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!response.ok) {
      console.error(`Google Places respondeu ${response.status}`);
      return { ok: false, message: "O Google recusou a consulta. Confira a chave e o faturamento." };
    }
    return { ok: true, places: parsePlaces(await response.json()) };
  } catch {
    return { ok: false, message: "O Google não respondeu. Tente de novo." };
  }
}

/** Guarda só o identificador do lugar que você confirmou. */
export async function confirmPlace(businessId: string, placeId: string): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from("businesses")
    .update({ google_place_id: z.string().regex(/^[A-Za-z0-9_-]{5,300}$/).parse(placeId) })
    .eq("id", z.uuid().parse(businessId));
  return error ? { ok: false, message: "Não deu para salvar." } : { ok: true };
}
