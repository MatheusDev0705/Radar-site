import { z } from "zod";
import type { Business } from "@/lib/business";
import { GEOCODE_DAILY_LIMIT, NOMINATIM_URL, geocodeParams } from "@/lib/geocode";
import { ApiError, readBody, withUser } from "@/server/api";
import { unwrap } from "@/server/data";
import { adminClient } from "@/server/supabase/admin";

const body = z.object({ businessId: z.uuid() });

export type GeocodeResult =
  | { status: "found"; lat: number; lon: number }
  | { status: "not_found" | "wait" | "daily" };

/** Localiza uma empresa por vez, com cache e fila de uma consulta por segundo. */
export async function POST(request: Request) {
  return withUser(async ({ supabase }): Promise<GeocodeResult> => {
    const { businessId } = await readBody(request, body);
    const business = unwrap(
      await supabase.rpc("get_business", { p_id: businessId }),
    ) as Business | null;
    if (!business) throw new ApiError(404, "Empresa não encontrada.");
    if (business.lat !== null && business.lon !== null) {
      return { status: "found", lat: business.lat, lon: business.lon };
    }
    const params = geocodeParams(business);
    if (!params || business.geocoded_at) return { status: "not_found" };

    const admin = adminClient();
    const query = params.toString();
    const cached = unwrap(
      await admin.from("geocode_cache").select("lat,lon").eq("query", query).maybeSingle(),
    ) as { lat: number | null; lon: number | null } | null;
    let point = cached;

    if (!point) {
      const slot = unwrap(
        await admin.rpc("take_geocode_slot", { p_daily: GEOCODE_DAILY_LIMIT }),
      ) as "ok" | "wait" | "daily";
      if (slot !== "ok") return { status: slot };

      const endpoint = process.env.NOMINATIM_URL || NOMINATIM_URL;
      const response = await fetch(`${endpoint}?${query}`, {
        headers: {
          // A política exige identificar o aplicativo.
          "user-agent": process.env.NOMINATIM_USER_AGENT || "Radar/0.1 (busca de comercios locais)",
          "accept-language": "pt-BR",
        },
        signal: AbortSignal.timeout(8000),
        cache: "no-store",
      });
      if (!response.ok) throw new ApiError(502, "O serviço de localização não respondeu.");
      const [first] = (await response.json()) as { lat: string; lon: string }[];
      point = first ? { lat: Number(first.lat), lon: Number(first.lon) } : { lat: null, lon: null };
      unwrap(await admin.from("geocode_cache").upsert({ query, ...point }));
    }

    unwrap(
      await supabase
        .from("businesses")
        .update({ lat: point.lat, lon: point.lon, geocoded_at: new Date().toISOString() })
        .eq("id", businessId),
    );
    return point.lat !== null && point.lon !== null
      ? { status: "found", lat: point.lat, lon: point.lon }
      : { status: "not_found" };
  });
}
