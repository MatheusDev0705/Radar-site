import { z } from "zod";
import { deviceOf, isBot } from "@/lib/visitor";
import { CODE, dailyVisitor, visitorUserId } from "@/server/preview";
import { adminClient } from "@/server/supabase/admin";

const event = z.object({ kind: z.enum(["visit", "cta"]) });
const done = () => new Response(null, { status: 204 });

/**
 * Contador da prévia, chamado pelo script da página. Responde sempre 204 para
 * não revelar nada a quem testar códigos.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/p/[code]">) {
  const { code } = await ctx.params;
  const agent = request.headers.get("user-agent");
  if (!CODE.test(code) || isBot(agent)) return done();

  const text = await request.text();
  if (text.length > 100) return done();
  let kind: "visit" | "cta";
  try {
    kind = event.parse(JSON.parse(text)).kind;
  } catch {
    return done();
  }
  // Quem está logado é você: não conta.
  if (await visitorUserId()) return done();

  const supabase = adminClient();
  const salt = await supabase.rpc("today_salt");
  if (salt.error) throw new Error(salt.error.message);
  const { error } = await supabase.rpc("record_preview_event", {
    p_code: code,
    p_kind: kind,
    p_device: deviceOf(agent!),
    p_visitor: dailyVisitor(salt.data as string, request.headers),
  });
  if (error) throw new Error(error.message);
  return done();
}
