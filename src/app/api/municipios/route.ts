import { z } from "zod";
import { normalizeText } from "@/lib/text";
import { ApiError, withUser } from "@/server/api";
import { unwrap } from "@/server/data";

const query = z.object({
  uf: z.string().regex(/^[A-Z]{2}$/),
  q: z.string().max(60),
});

/** Autocomplete de cidade, com ou sem acento. */
export async function GET(request: Request) {
  return withUser(async ({ supabase }) => {
    const parsed = query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) throw new ApiError(400, "Escolha o estado.");
    const term = normalizeText(parsed.data.q).replace(/[%_*\\,()]/g, "");
    if (term.length < 2) return [];

    const find = async (pattern: string) =>
      unwrap(
        await supabase
          .from("municipalities")
          .select("ibge_code,name,uf")
          .eq("uf", parsed.data.uf)
          .like("search_name", pattern)
          .order("search_name")
          .limit(8),
      ) as { ibge_code: number; name: string; uf: string }[];

    // Primeiro quem começa com o texto; depois quem o contém.
    const starts = await find(`${term}%`);
    const contains = starts.length < 8 ? await find(`%${term}%`) : [];
    const unique = new Map([...starts, ...contains].map((c) => [c.ibge_code, c]));
    return [...unique.values()].slice(0, 8);
  });
}
