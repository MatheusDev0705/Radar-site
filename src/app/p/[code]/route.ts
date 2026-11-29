import { renderSite } from "@/lib/site/render";
import { siteContentSchema, type SiteContent } from "@/lib/site/types";
import { CODE, PREVIEW_CSP, allowPublic, visitorUserId } from "@/server/preview";
import { publicAssets } from "@/server/sites";
import { adminClient } from "@/server/supabase/admin";

interface Preview {
  owner_id: string;
  content: SiteContent;
  owner_name: string;
  owner_whatsapp: string;
}

const headers = {
  "content-type": "text/html; charset=utf-8",
  "cache-control": "private, no-store",
  "x-robots-tag": "noindex, nofollow",
  "content-security-policy": PREVIEW_CSP,
};

const GONE = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Prévia indisponível</title></head><body style="font-family:system-ui,sans-serif;max-width:30rem;margin:20vh auto;padding:0 20px"><h1>Esta prévia não está mais disponível</h1><p>Peça um novo link para quem enviou.</p></body></html>`;

/** Página pública da prévia. Mostra só o que está no site. */
export async function GET(request: Request, ctx: RouteContext<"/p/[code]">) {
  const { code } = await ctx.params;
  if (!allowPublic("page", request.headers)) {
    return new Response("Muitos acessos. Tente de novo em um minuto.", {
      status: 429,
      headers: { "content-type": "text/plain; charset=utf-8", "retry-after": "60" },
    });
  }
  let preview: Preview | null = null;
  if (CODE.test(code)) {
    const { data, error } = await adminClient().rpc("public_preview", { p_code: code });
    if (error) throw new Error(error.message);
    preview = data as Preview | null;
  }
  // O conteúdo vem do banco: só é desenhado se estiver no formato esperado.
  const content = preview && siteContentSchema.safeParse(preview.content);
  if (!preview || !content?.success) return new Response(GONE, { status: 404, headers });

  // Suas visitas não contam: sem o script, nada é enviado.
  const mine = (await visitorUserId()) === preview.owner_id;
  const origin = new URL(request.url).origin;
  const html = renderSite(content.data, {
    assets: publicAssets(content.data),
    url: `${origin}/p/${code}`,
    preview: {
      ownerName: preview.owner_name,
      ownerWhatsapp: preview.owner_whatsapp,
      trackUrl: mine ? undefined : `/api/p/${code}`,
    },
  });
  return new Response(html, { headers });
}

