import { z } from "zod";
import { regionSchema } from "@/lib/overpass";
import { ApiError, readBody, withUser } from "@/server/api";
import { unwrap } from "@/server/data";
import { cacheKey } from "@/server/search";

const body = z.object({
  ibgeCode: z.number().int().min(1_000_000).max(9_999_999),
  niches: z
    .array(z.string().regex(/^[a-z0-9-]{1,60}$/))
    .min(1, "Escolha ao menos um nicho.")
    .max(20, "Escolha até 20 nichos por busca."),
  region: regionSchema,
  force: z.boolean().default(false),
});

export async function POST(request: Request) {
  return withUser(async ({ supabase }) => {
    const { ibgeCode, niches, region, force } = await readBody(request, body);
    const items = [...new Set(niches)].map((niche) => ({
      niche_slug: niche,
      cache_key: cacheKey(ibgeCode, niche, region),
    }));
    const { data, error } = await supabase.rpc("create_search", {
      p_ibge: ibgeCode,
      p_region: region,
      p_items: items,
      p_force: force,
    });
    // 23503: cidade ou nicho que não existe no banco.
    if (error?.code === "23503") throw new ApiError(400, "Cidade ou nicho desconhecido.");
    return { id: unwrap({ data, error }) as string };
  });
}
