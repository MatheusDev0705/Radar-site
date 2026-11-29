import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { supabaseEnv } from "@/lib/env";
import { sessionCookie } from "@/lib/security";

/** Cliente do usuário logado (respeita as regras de acesso). Um por requisição. */
export async function createClient() {
  const env = supabaseEnv();
  if (!env) throw new Error("Supabase não configurado.");
  const cookieStore = await cookies();
  const protocol = (await headers()).get("x-forwarded-proto");

  return createServerClient(env.url, env.key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, sessionCookie(options, protocol));
          }
        } catch {
          // Em Server Components não dá para gravar cookies; o proxy renova a sessão.
        }
      },
    },
  });
}
