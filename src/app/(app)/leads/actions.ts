"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/app/(app)/crm-actions";
import type { FormState } from "@/components/ui/form-status";
import { LEAD_STATUSES } from "@/lib/business";
import { parseTags } from "@/lib/crm";
import { parseBRL } from "@/lib/money";
import { requireUser } from "@/server/auth";
import { removeSiteFiles } from "@/server/sites";

const uuid = z.uuid();
const FAILED = "Não deu para salvar. Confira sua internet e tente de novo.";

export async function setLeadStatus(id: string, status: string): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("set_lead_status", {
    p_lead: uuid.parse(id),
    p_status: z.enum(LEAD_STATUSES).parse(status),
  });
  if (error) {
    return {
      ok: false,
      message: error.code === "P0001" ? "“Não quer contato” não pode ser desfeito." : FAILED,
    };
  }
  revalidatePath("/leads", "layout");
  return { ok: true };
}

const money = z.string().transform((value, ctx) => {
  const cents = parseBRL(value);
  if (cents === null || cents > 2_000_000_000) {
    ctx.addIssue({ code: "custom", message: "Digite um valor em reais, como 1.500,00." });
    return z.NEVER;
  }
  return cents;
});

const leadSchema = z.object({
  setup_price_cents: money,
  monthly_price_cents: money,
  next_action: z.string().trim().max(200, "Use até 200 caracteres."),
  next_action_on: z.union([z.literal(""), z.iso.date("Escolha uma data válida.")]),
  tags: z.string().max(500),
});

export async function saveLead(id: string, _previous: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const values = Object.fromEntries([...formData].map(([k, v]) => [k, String(v)]));
  const parsed = leadSchema.safeParse(values);
  if (!parsed.success) {
    const errors = Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message]));
    return { values, errors, message: "Confira os campos marcados." };
  }
  const data = parsed.data;
  const leadId = uuid.parse(id);

  const current = await supabase
    .from("leads")
    .select("next_action,next_action_on,next_action_auto")
    .eq("id", leadId)
    .single();
  if (current.error) return { values, message: FAILED };
  const unchanged =
    (current.data.next_action ?? "") === data.next_action &&
    (current.data.next_action_on ?? "") === data.next_action_on;

  const { error } = await supabase
    .from("leads")
    .update({
      setup_price_cents: data.setup_price_cents,
      monthly_price_cents: data.monthly_price_cents,
      next_action: data.next_action || null,
      next_action_on: data.next_action_on || null,
      // Depois de editada por você, a ação deixa de ser o lembrete automático.
      next_action_auto: unchanged && current.data.next_action_auto,
      tags: parseTags(data.tags),
    })
    .eq("id", leadId);
  if (error) return { values, message: FAILED };

  revalidatePath("/leads", "layout");
  return { ok: true, message: "Lead salvo." };
}

export async function completeAction(id: string) {
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from("leads")
    .update({ next_action: null, next_action_on: null, next_action_auto: false })
    .eq("id", uuid.parse(id));
  if (error) throw new Error(error.message);
  revalidatePath("/leads", "layout");
}

export async function addNote(id: string, _previous: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const body = z.string().trim().min(1).max(4000).safeParse(formData.get("note"));
  if (!body.success) return { message: "Escreva a nota (até 4.000 caracteres)." };
  const { error } = await supabase.rpc("add_note", { p_lead: uuid.parse(id), p_body: body.data });
  if (error) return { values: { note: body.data }, message: FAILED };
  revalidatePath(`/leads/${id}`);
  return { ok: true, message: "Nota salva." };
}

/** Tira do CRM sem bloquear a empresa. */
export async function removeLead(id: string) {
  const { supabase, userId } = await requireUser();
  await removeSiteFiles(supabase, userId, [uuid.parse(id)]);
  const { error } = await supabase.from("leads").delete().eq("id", uuid.parse(id));
  if (error) throw new Error(error.message);
  revalidatePath("/leads", "layout");
  redirect("/leads");
}

export async function deleteBusinessData(businessId: string) {
  const { supabase, userId } = await requireUser();
  const leads = await supabase.from("leads").select("id").eq("business_id", uuid.parse(businessId));
  if (leads.error) throw new Error(leads.error.message);
  await removeSiteFiles(supabase, userId, leads.data.map((l) => l.id as string));
  const { error } = await supabase.rpc("delete_business", { p_business: uuid.parse(businessId) });
  if (error) throw new Error(error.message);
  revalidatePath("/leads", "layout");
  redirect("/leads");
}
