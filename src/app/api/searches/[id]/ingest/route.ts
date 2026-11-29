import { z } from "zod";
import { parseId, readBody, withUser } from "@/server/api";
import { ingestElements } from "@/server/search";

export const maxDuration = 60;

const point = z.object({ lat: z.number(), lon: z.number() });
const body = z.object({
  elements: z
    .array(
      z.object({
        type: z.enum(["node", "way", "relation"]),
        id: z.number().int().positive(),
        lat: z.number().optional(),
        lon: z.number().optional(),
        center: point.optional(),
        tags: z.record(z.string().max(255), z.string().max(1000)).optional(),
      }),
    )
    .max(200),
});

/** Recebe um lote de resultados da Overpass, unifica e grava. */
export async function POST(request: Request, ctx: RouteContext<"/api/searches/[id]/ingest">) {
  return withUser(async (context) => {
    const id = parseId((await ctx.params).id);
    const { elements } = await readBody(request, body, 2_000_000);
    await ingestElements(context, id, elements);
  });
}
