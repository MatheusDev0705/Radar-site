import { z } from "zod";
import { parseId, readBody, withUser } from "@/server/api";
import { verifyDomains } from "@/server/search";

export const maxDuration = 60;

export async function POST(request: Request, ctx: RouteContext<"/api/searches/[id]/verify">) {
  return withUser(async (context) => {
    const id = parseId((await ctx.params).id);
    await readBody(request, z.object({}));
    return verifyDomains(context, id);
  });
}
