import type { GeocodeResult } from "@/app/api/geocode/route";
import { api } from "./client-api";

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Localiza uma empresa, esperando a vez na fila. */
export async function locate(businessId: string, signal: AbortSignal): Promise<GeocodeResult> {
  for (let attempt = 0; ; attempt++) {
    const result = await api<GeocodeResult>("/api/geocode", { businessId }, signal);
    if (result.status !== "wait" || attempt >= 5) return result;
    await pause(1200);
  }
}

export const needsLocation = (b: {
  lat: number | null;
  street: string | null;
  geocoded_at?: string | null;
}) => b.lat === null && Boolean(b.street) && !b.geocoded_at;
