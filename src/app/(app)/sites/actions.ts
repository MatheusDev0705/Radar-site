"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/app/(app)/crm-actions";
import type { LeadDetail } from "@/lib/crm";
import { defaultContent } from "@/lib/site/defaults";
import { renderSite, TEMPLATES } from "@/lib/site/render";
import { siteContentSchema } from "@/lib/site/types";
import { requireUser } from "@/server/auth";
import { getNiche, unwrap } from "@/server/data";
import { BUCKET, publicAssets } from "@/server/sites";

/** Gera o site do lead com os dados da empresa e abre o editor. */
export async function createSite(leadId: string) {
  const { supabase } = await requireUser();
  const id = z.uuid().parse(leadId);
  const lead = unwrap(await supabase.rpc("get_lead", { p_id: id })) as LeadDetail | null;
  if (!lead) throw new Error("Lead não encontrado.");
  const niche = await getNiche(lead.business.niche_slug);
  if (!niche || !TEMPLATES[niche.site_template]) throw new Error("Modelo indisponível.");

  const content = siteContentSchema.parse(
    defaultContent({
      business: lead.business,
      city: lead.city,
      niche: {
        slug: niche.slug,
        name: niche.name,
        services: niche.services,
        siteTemplate: niche.site_template,
      },
    }),
  );
  const siteId = unwrap(
    await supabase.rpc("create_site", {
      p_lead: id,
      p_template: content.template,
      p_content: content,
      p_html: renderSite(content, { assets: publicAssets(content) }),
    }),
  ) as string;
  revalidatePath(`/leads/${id}`);
  redirect(`/sites/${siteId}`);
}

export async function saveSite(siteId: string, input: unknown): Promise<ActionResult> {
  const { supabase, userId } = await requireUser();
  const id = z.uuid().parse(siteId);
  const parsed = siteContentSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, message: `Confira "${issue.path.join(" > ")}": ${issue.message}` };
  }
  const content = parsed.data;
  const images = [content.logo, ...content.photos].filter((p) => p !== null);
  if (images.some((path) => !path.startsWith(`${userId}/${id}/`))) {
    return { ok: false, message: "Imagem de outro site." };
  }

  const current = await supabase.from("sites").select("content").eq("id", id).maybeSingle();
  if (current.error || !current.data) return { ok: false, message: "Site não encontrado." };

  const { error } = await supabase
    .from("sites")
    .update({
      content,
      template: content.template,
      html: renderSite(content, { assets: publicAssets(content) }),
    })
    .eq("id", id);
  if (error) return { ok: false, message: "Não deu para salvar. Tente de novo." };

  // Apaga as imagens que saíram do site.
  const before = current.data.content as { logo: string | null; photos: string[] };
  const removed = [before.logo, ...before.photos].filter(
    (p): p is string => Boolean(p) && !images.includes(p!),
  );
  if (removed.length > 0) await supabase.storage.from(BUCKET).remove(removed);

  revalidatePath(`/sites/${id}`);
  return { ok: true };
}

/** Liga o link de prévia por alguns dias. */
export async function publishPreview(siteId: string, days: number): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const valid = z.number().int().min(1).max(365).safeParse(days);
  if (!valid.success) return { ok: false, message: "Use de 1 a 365 dias." };
  const { error } = await supabase.rpc("publish_preview", {
    p_site: z.uuid().parse(siteId),
    p_days: valid.data,
  });
  if (error) return { ok: false, message: "Não deu para publicar. Tente de novo." };
  revalidatePath(`/sites/${siteId}`);
  return { ok: true };
}

export async function disablePreview(siteId: string): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const { error } = await supabase
    .from("sites")
    .update({ active: false })
    .eq("id", z.uuid().parse(siteId));
  if (error) return { ok: false, message: "Não deu para desativar. Tente de novo." };
  revalidatePath(`/sites/${siteId}`);
  return { ok: true };
}
