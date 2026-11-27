"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/components/ui/form-status";
import { parseBRL } from "@/lib/money";
import { requireUser } from "@/server/auth";

export async function saveGoal(_previous: FormState, formData: FormData): Promise<FormState> {
  const { supabase, userId } = await requireUser();
  const typed = String(formData.get("goal") ?? "");
  const cents = parseBRL(typed);
  if (cents === null || cents > 2_000_000_000) {
    return { values: { goal: typed }, message: "Digite um valor em reais, como 5.000,00." };
  }
  const { error } = await supabase
    .from("profiles")
    .upsert({ user_id: userId, monthly_goal_cents: cents });
  if (error) return { values: { goal: typed }, message: "Não deu para salvar. Tente de novo." };
  revalidatePath("/");
  return { ok: true, message: "Meta salva." };
}

/** Marca como vistos os cliques em "Quero esse site" de um lead. */
export async function markClicksSeen(ids: number[]) {
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from("preview_events")
    .update({ read_at: new Date().toISOString() })
    .in("id", z.array(z.number().int().positive()).min(1).max(500).parse(ids));
  if (error) throw new Error(error.message);
  revalidatePath("/");
}
