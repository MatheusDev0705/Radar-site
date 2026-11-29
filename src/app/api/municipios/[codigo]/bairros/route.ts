import { z } from "zod";
import { ApiError, readBody, withUser } from "@/server/api";
import { unwrap } from "@/server/data";

const position = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);

const body = z.object({
  neighborhoods: z
    .array(
      z.object({
        id: z.number().int().positive(),
        name: z.string().trim().min(1).max(120),
        geometry: z.array(z.array(z.array(position).min(4).max(5000)).max(5)).min(1).max(50),
      }),
    )
    .min(1)
    .max(500),
});

const code = (value: string) => {
  if (!/^\d{7}$/.test(value)) throw new ApiError(404, "Município não encontrado.");
  return Number(value);
};

export async function GET(_request: Request, ctx: RouteContext<"/api/municipios/[codigo]/bairros">) {
  return withUser(async ({ supabase }) => {
    const ibge = code((await ctx.params).codigo);
    const rows = unwrap(
      await supabase.from("neighborhoods").select("osm_id,name").eq("ibge_code", ibge).order("name"),
    ) as { osm_id: number; name: string }[];
    return rows.map((r) => ({ id: r.osm_id, name: r.name }));
  });
}

/** Guarda os bairros que o navegador baixou do OpenStreetMap. */
export async function POST(request: Request, ctx: RouteContext<"/api/municipios/[codigo]/bairros">) {
  return withUser(async ({ supabase, userId }) => {
    const ibge = code((await ctx.params).codigo);
    const { neighborhoods } = await readBody(request, body, 4_500_000);
    unwrap(
      await supabase.from("neighborhoods").upsert(
        neighborhoods.map((n) => ({
          user_id: userId,
          osm_id: n.id,
          ibge_code: ibge,
          name: n.name,
          geometry: n.geometry,
        })),
      ),
    );
    return { saved: neighborhoods.length };
  });
}
