/**
 * Conferência no Google Places (Text Search New), uma empresa por vez.
 *
 * Os termos do Google restringem muito o que se pode fazer com os dados
 * (https://developers.google.com/maps/documentation/places/web-service/policies):
 * não guardar nomes, endereços ou telefones, não exportar e não usar em mapa de
 * outro fornecedor. Por isso o resultado é só mostrado na hora, com a
 * atribuição, e apenas o place_id é guardado, quando você confirma.
 */
import { z } from "./zod";

export const PLACES_URL = "https://places.googleapis.com/v1/places:searchText";

/** Só o necessário. Telefone e site colocam a chamada na faixa Enterprise. */
export const FIELD_MASK = [
  "id",
  "displayName",
  "formattedAddress",
  "nationalPhoneNumber",
  "websiteUri",
  "rating",
  "userRatingCount",
  "businessStatus",
  "googleMapsUri",
]
  .map((field) => `places.${field}`)
  .join(",");

export function searchBody(parts: (string | null | undefined)[]) {
  return {
    textQuery: parts.filter(Boolean).join(", "),
    languageCode: "pt-BR",
    regionCode: "BR",
    pageSize: 3,
  };
}

const STATUS: Record<string, string> = {
  OPERATIONAL: "Em funcionamento",
  CLOSED_TEMPORARILY: "Fechada temporariamente",
  CLOSED_PERMANENTLY: "Fechada",
  FUTURE_OPENING: "Ainda vai abrir",
};

const place = z.object({
  id: z.string(),
  displayName: z.object({ text: z.string() }).optional(),
  formattedAddress: z.string().optional(),
  nationalPhoneNumber: z.string().optional(),
  websiteUri: z.string().optional(),
  rating: z.number().optional(),
  userRatingCount: z.number().optional(),
  businessStatus: z.string().optional(),
  googleMapsUri: z.string().optional(),
});

export interface GooglePlace {
  placeId: string;
  name: string;
  address: string;
  phone: string;
  website: string | null;
  rating: number | null;
  ratingCount: number;
  status: string;
  mapsUrl: string | null;
}

const link = (url: string | undefined) => (url && /^https?:\/\//.test(url) ? url : null);

export function parsePlaces(json: unknown): GooglePlace[] {
  const { places = [] } = z.object({ places: z.array(place).optional() }).parse(json);
  return places.map((p) => ({
    placeId: p.id,
    name: p.displayName?.text ?? "(sem nome)",
    address: p.formattedAddress ?? "",
    phone: p.nationalPhoneNumber ?? "",
    website: link(p.websiteUri),
    rating: p.rating ?? null,
    ratingCount: p.userRatingCount ?? 0,
    status: STATUS[p.businessStatus ?? ""] ?? "",
    mapsUrl: link(p.googleMapsUri),
  }));
}
