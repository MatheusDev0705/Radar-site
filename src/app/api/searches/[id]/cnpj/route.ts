import { z } from "zod";
import { parseId, readBody, withUser } from "@/server/api";
import { CNPJ_LIMIT, ingestCnpj } from "@/server/search";

export const maxDuration = 60;

const body = z.object({ offset: z.number().int().min(0).max(CNPJ_LIMIT) });

/** Um lote da base do CNPJ por chamada. */
export async function POST(request: Request, ctx: RouteContext<"/api/searches/[id]/cnpj">) {
  return withUser(async (context) => {
    const id = parseId((await ctx.params).id);
    const { offset } = await readBody(request, body);
    return ingestCnpj(context, id, offset);
  });
}
