"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/components/ui/form-status";
import { clientAddress, createLimiter, isOwner } from "@/lib/security";
import { createClient } from "@/server/supabase/server";

const WINDOW = 15 * 60_000;
// 5 erros do mesmo lugar ou 30 no mesmo e-mail, a cada 15 minutos.
const byAddress = createLimiter(5, WINDOW);
const byEmail = createLimiter(30, WINDOW);
const WRONG = "E-mail ou senha incorretos.";

const credentials = z.object({
  email: z.string().trim().pipe(z.email()),
  password: z.string().min(1).max(200),
});

export async function signIn(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = { email: String(formData.get("email") ?? "") };
  const parsed = credentials.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { values, message: "Preencha um e-mail válido e a senha." };

  const email = parsed.data.email.toLowerCase();
  const key = `${clientAddress(await headers())}|${email}`;
  if (byAddress.blocked(key) || byEmail.blocked(email)) {
    return { values, message: "Muitas tentativas. Espere 15 minutos e tente de novo." };
  }
  const failed = () => {
    byAddress.take(key);
    byEmail.take(email);
    return { values, message: WRONG };
  };
  // Nem chega a testar a senha de quem não é o dono.
  if (!isOwner(email)) return failed();

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return error.code === "invalid_credentials"
      ? failed()
      : { values, message: "Não deu para entrar agora. Confira sua internet e tente de novo." };
  }
  byAddress.clear(key);
  byEmail.clear(email);
  redirect("/");
}
