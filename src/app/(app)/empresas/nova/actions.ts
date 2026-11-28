"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/ui/form-status";
import { manualCandidate, manualSchema } from "@/lib/manual";
import { fieldErrors } from "@/lib/settings";
import { requireUser } from "@/server/auth";
import { unwrap } from "@/server/data";
import { saveManual } from "@/server/search";

export async function addBusiness(_previous: FormState, formData: FormData): Promise<FormState> {
  const { supabase, userId } = await requireUser();
  const values = Object.fromEntries([...formData].map(([k, v]) => [k, String(v)]));
  const parsed = manualSchema.safeParse(values);
  if (!parsed.success) {
    return { values, errors: fieldErrors(parsed.error), message: "Confira os campos marcados." };
  }

  const id = await saveManual(
    { supabase, userId },
    manualCandidate(parsed.data, randomUUID()),
  );
  if (!id) {
    return { values, message: "Esta empresa pediu para não ser contatada e não pode ser adicionada." };
  }

  unwrap(await supabase.rpc("add_to_crm", { p_ids: [id] }));
  const lead = unwrap(
    await supabase.from("leads").select("id").eq("business_id", id).single(),
  ) as { id: string };
  if (parsed.data.note) {
    unwrap(await supabase.rpc("add_note", { p_lead: lead.id, p_body: parsed.data.note }));
  }
  redirect(`/leads/${lead.id}`);
}
