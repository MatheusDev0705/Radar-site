"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/ui/form-status";
import { fieldErrors, settingsSchema } from "@/lib/settings";
import { requireUser } from "@/server/auth";

export async function saveSettings(_previous: FormState, formData: FormData): Promise<FormState> {
  const { supabase, userId } = await requireUser();
  const values = Object.fromEntries([...formData].map(([key, value]) => [key, String(value)]));
  const parsed = settingsSchema.safeParse(values);
  if (!parsed.success) {
    return { values, errors: fieldErrors(parsed.error), message: "Confira os campos marcados." };
  }

  const { error } = await supabase.from("profiles").upsert({ user_id: userId, ...parsed.data });
  if (error) return { values, message: "Não deu para salvar. Tente de novo." };

  revalidatePath("/", "layout");
  return { ok: true, message: "Configurações salvas." };
}
