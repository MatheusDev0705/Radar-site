import { z } from "zod";
import { parseId, readBody, withUser } from "@/server/api";
import { unwrap } from "@/server/data";

const body = z.object({
  error: z.string().max(300).nullable(),
  source: z.enum(["osm", "cnpj"]),
});

export async function POST(request: Request, ctx: RouteContext<"/api/searches/[id]/finish">) {
  return withUser(async ({ supabase }) => {
    const id = parseId((await ctx.params).id);
    const { error, source } = await readBody(request, body);
    unwrap(
      await supabase.rpc("finish_search", { p_search: id, p_error: error, p_source: source }),
    );
  });
}
