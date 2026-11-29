import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { supabaseEnv } from "@/lib/env";
import { isOwner } from "@/lib/security";
import { createClient } from "./supabase/server";

/** Exige login. Use em toda página e ação protegida. */
export const requireUser = cache(async () => {
  await connection(); // telas protegidas nunca são geradas na compilação
  if (!supabaseEnv()) redirect("/entrar");
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims || !isOwner(claims.email)) redirect("/entrar");
  return { supabase, userId: claims.sub, email: claims.email ?? "" };
});
