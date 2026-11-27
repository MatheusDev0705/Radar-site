import "server-only";
import { supabaseEnv } from "@/lib/env";
import type { SiteAssets, SiteContent } from "@/lib/site/types";
import { requireUser } from "./auth";
import { unwrap } from "./data";

export const BUCKET = "site-assets";

export const assetUrl = (path: string) =>
  `${supabaseEnv()!.url}/storage/v1/object/public/${BUCKET}/${path}`;

export const publicAssets = (content: SiteContent): SiteAssets => ({
  logo: content.logo ? assetUrl(content.logo) : null,
  photos: content.photos.map(assetUrl),
});

export interface SiteRow {
  id: string;
  lead_id: string;
  template: string;
  content: SiteContent;
  html: string;
  preview_code: string | null;
  active: boolean;
  expires_at: string | null;
  updated_at: string;
}

/** O link está no ar agora. */
export const isLive = (site: Pick<SiteRow, "active" | "expires_at">) =>
  site.active && (!site.expires_at || Date.parse(site.expires_at) > Date.now());

type Client = Awaited<ReturnType<typeof requireUser>>["supabase"];

/** Apaga as imagens dos sites dos leads informados. */
export async function removeSiteFiles(supabase: Client, userId: string, leadIds: string[]) {
  if (leadIds.length === 0) return;
  const sites = unwrap(
    await supabase.from("sites").select("id").in("lead_id", leadIds),
  ) as { id: string }[];
  const bucket = supabase.storage.from(BUCKET);
  for (const site of sites) {
    const folder = `${userId}/${site.id}`;
    const files = unwrap(await bucket.list(folder)) ?? [];
    if (files.length > 0) unwrap(await bucket.remove(files.map((f) => `${folder}/${f.name}`)));
  }
}
