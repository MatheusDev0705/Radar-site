import "server-only";
import { requireUser } from "./auth";
import { getSettings, listNiches, unwrap } from "./data";

export interface NicheInfo {
  name: string;
  category: string;
  categorySlug: string;
  icon: string;
  messages: string[];
}

/** Tudo o que os cartões de empresa precisam para montar mensagens. */
export async function getContactContext() {
  const { supabase } = await requireUser();
  const [niches, settings, overrides, today, total] = await Promise.all([
    listNiches(),
    getSettings(),
    supabase.from("niche_overrides").select("niche_slug,message_templates"),
    supabase.rpc("messages_sent_today"),
    supabase.from("lead_events").select("*", { count: "exact", head: true }).eq("type", "message_sent"),
  ]);
  const mine = new Map(
    (unwrap(overrides) as { niche_slug: string; message_templates: string[] | null }[]).map((o) => [
      o.niche_slug,
      o.message_templates,
    ]),
  );
  unwrap(total);

  return {
    niches: Object.fromEntries(
      niches.map((n): [string, NicheInfo] => [
        n.slug,
        {
          name: n.name,
          category: n.category_name,
          categorySlug: n.category_slug,
          icon: n.icon,
          messages: mine.get(n.slug) ?? n.message_templates,
        },
      ]),
    ),
    sender: { name: settings.display_name, signature: settings.signature },
    dailyLimit: settings.daily_message_limit,
    sentToday: unwrap(today) as number,
    sentTotal: total.count ?? 0,
  };
}

export type ContactContext = Awaited<ReturnType<typeof getContactContext>>;
