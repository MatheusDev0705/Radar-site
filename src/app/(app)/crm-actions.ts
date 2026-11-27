"use server";

import { z } from "zod";
import { requireUser } from "@/server/auth";

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; message: string };

const ids = z.array(z.uuid()).min(1).max(5000);
const message = z.object({
  businessId: z.uuid(),
  variant: z.number().int().min(0).max(2),
  text: z.string().max(2000),
});

const FAILED = "Não deu para salvar. Confira sua internet e tente de novo.";

export async function addToCrm(input: string[]): Promise<ActionResult<{ added: number }>> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("add_to_crm", { p_ids: ids.parse(input) });
  return error ? { ok: false, message: FAILED } : { ok: true, added: data as number };
}

/** Registra a abertura do WhatsApp ou a confirmação de que a mensagem foi enviada. */
export async function registerMessage(
  type: "whatsapp_opened" | "message_sent",
  input: z.infer<typeof message>,
): Promise<ActionResult<{ leadId: string }>> {
  const { supabase } = await requireUser();
  const { businessId, variant, text } = message.parse(input);
  const { data, error } = await supabase.rpc("register_message", {
    p_business: businessId,
    p_type: z.enum(["whatsapp_opened", "message_sent"]).parse(type),
    p_data: { variant, text },
  });
  if (error) {
    return {
      ok: false,
      message: error.code === "P0001" ? "Esta empresa pediu para não ser contatada." : FAILED,
    };
  }
  return { ok: true, leadId: data as string };
}

export async function blockBusiness(id: string): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("block_business", { p_business: z.uuid().parse(id) });
  return error ? { ok: false, message: FAILED } : { ok: true };
}

export async function setNotChain(id: string, notChain: boolean): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from("businesses")
    .update({ not_chain: z.boolean().parse(notChain) })
    .eq("id", z.uuid().parse(id));
  return error ? { ok: false, message: FAILED } : { ok: true };
}
