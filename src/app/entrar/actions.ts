"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/components/ui/form-status";
import { createClient } from "@/server/supabase/server";

const credentials = z.object({
  email: z.string().trim().pipe(z.email()),
  password: z.string().min(1),
});

export async function signIn(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = { email: String(formData.get("email") ?? "") };
  const parsed = credentials.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { values, message: "Preencha um e-mail válido e a senha." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return {
      values,
      message:
        error.code === "invalid_credentials"
          ? "E-mail ou senha incorretos."
          : "Não deu para entrar agora. Confira sua internet e tente de novo.",
    };
  }
  redirect("/");
}
