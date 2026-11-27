"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/server/auth";

export async function deleteSearch(id: string) {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("searches").delete().eq("id", z.uuid().parse(id));
  if (error) throw new Error(error.message);
  revalidatePath("/buscas");
}
