import { ApiError, withUser } from "@/server/api";

/** Contorno do município (API de Malhas do IBGE), guardado em cache por 30 dias. */
export async function GET(_request: Request, ctx: RouteContext<"/api/municipios/[codigo]/limite">) {
  return withUser(async () => {
    const { codigo } = await ctx.params;
    if (!/^\d{7}$/.test(codigo)) throw new ApiError(404, "Município não encontrado.");
    const response = await fetch(
      `https://servicodados.ibge.gov.br/api/v3/malhas/municipios/${codigo}?formato=application/vnd.geo%2Bjson&qualidade=intermediaria`,
      { next: { revalidate: 2_592_000 }, signal: AbortSignal.timeout(8000) },
    );
    if (!response.ok) throw new ApiError(502, "O IBGE não respondeu. Tente de novo.");
    return new Response(await response.text(), {
      headers: {
        "content-type": "application/geo+json",
        "cache-control": "private, max-age=2592000",
      },
    });
  });
}
