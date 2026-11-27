"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/components/ui/form-status";
import { templateProblems } from "@/lib/whatsapp";
import { requireUser } from "@/server/auth";

const slugSchema = z.string().regex(/^[a-z0-9-]{1,60}$/);
const template = z.string().trim().max(1000, "Use até 1.000 caracteres.");

export async function saveNiche(
  slug: string,
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const { supabase, userId } = await requireUser();
  const values = Object.fromEntries([...formData].map(([k, v]) => [k, String(v)]));
  const errors: Record<string, string> = {};

  const templates = [0, 1, 2].map((index) => {
    const name = `message_${index}`;
    const parsed = template.safeParse((values[name] ?? "").replace(/\r\n/g, "\n"));
    const problems = parsed.success
      ? templateProblems(parsed.data)
      : parsed.error.issues.map((i) => i.message);
    if (problems.length > 0) errors[name] = problems.join(" ");
    return parsed.data ?? "";
  });

  const services = (values.services ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
  if (services.length === 0 || services.length > 20 || services.some((s) => s.length > 80)) {
    errors.services = "Escreva de 1 a 20 serviços, um por linha, com até 80 caracteres cada.";
  }

  if (Object.keys(errors).length > 0) {
    return { values, errors, message: "Confira os campos marcados." };
  }

  const { error } = await supabase.from("niche_overrides").upsert({
    user_id: userId,
    niche_slug: slugSchema.parse(slug),
    message_templates: templates,
    services,
  });
  if (error) return { values, message: "Não deu para salvar. Tente de novo." };

  revalidatePath(`/nichos/${slug}`);
  return { ok: true, message: "Salvo." };
}

export async function restoreNiche(slug: string) {
  const { supabase, userId } = await requireUser();
  const { error } = await supabase
    .from("niche_overrides")
    .delete()
    .eq("user_id", userId)
    .eq("niche_slug", slugSchema.parse(slug));
  if (error) throw new Error(error.message);
  revalidatePath(`/nichos/${slug}`);
}
