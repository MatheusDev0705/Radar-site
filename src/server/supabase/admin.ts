import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "@/lib/env";

/**
 * Cliente com a chave secreta, que ignora o RLS. Só para a prévia pública, e
 * apenas por meio das funções preparadas para isso.
 */
export function adminClient() {
  const env = supabaseEnv();
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!env || !key) throw new Error("Defina SUPABASE_SECRET_KEY no servidor.");
  return createClient(env.url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
