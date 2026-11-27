import { z } from "zod";
import { regionSchema } from "@/lib/overpass";
import { ApiError, readBody, withUser } from "@/server/api";
import { unwrap } from "@/server/data";
import { cacheKey } from "@/server/search";

const body = z.object({
  /** Nulo só na busca do estado inteiro. */
  ibgeCode: z.number().int().min(1_000_000).max(9_999_999).nullable(),
  niches: z
    .array(z.string().regex(/^[a-z0-9-]{1,60}$/))
    .min(1, "Escolha ao menos um nicho.")
    .max(20, "Escolha até 20 nichos por busca."),
  sources: z.array(z.enum(["osm", "cnpj"])).min(1, "Escolha ao menos uma fonte.").default(["osm"]),
  region: regionSchema,
  force: z.boolean().default(false),
});

export async function POST(request: Request) {
  return withUser(async ({ supabase }) => {
    const { ibgeCode, niches, sources, region, force } = await readBody(request, body);
    if (region.type === "state") {
      if (sources.some((s) => s !== "cnpj")) {
        throw new ApiError(400, "O estado inteiro só pode ser buscado na fonte CNPJ.");
      }
    } else if (ibgeCode === null) {
      throw new ApiError(400, "Escolha a cidade.");
    }
    if (region.type === "radius" && sources.includes("cnpj")) {
      throw new ApiError(400, "A fonte CNPJ não tem coordenadas: use cidade ou bairros.");
    }

    const city = region.type === "state" ? null : ibgeCode;
    const items = [...new Set(sources)].flatMap((source) =>
      [...new Set(niches)].map((niche) => ({
        niche_slug: niche,
        source,
        cache_key: cacheKey(city, niche, region, source),
      })),
    );
    const { data, error } = await supabase.rpc("create_search", {
      p_ibge: city,
      p_region: region,
      p_items: items,
      p_force: force,
    });
    // 23503: cidade ou nicho que não existe no banco.
    if (error?.code === "23503") throw new ApiError(400, "Cidade ou nicho desconhecido.");
    return { id: unwrap({ data, error }) as string };
  });
}
