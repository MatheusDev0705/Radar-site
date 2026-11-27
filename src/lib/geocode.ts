/**
 * Geocodificação sob demanda pelo Nominatim.
 * Política: https://operations.osmfoundation.org/policies/nominatim/
 * (1 requisição por segundo no máximo, identificação, cache e nada de lotes).
 */
export const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";

/** Consultas por dia. A política não permite uso em massa. */
export const GEOCODE_DAILY_LIMIT = 300;
/** Quantas empresas localizar cada vez que o mapa é aberto. */
export const GEOCODE_PER_VIEW = 10;

export interface Address {
  street: string | null;
  house_number: string | null;
  postcode: string | null;
  city_name?: string;
  uf?: string;
}

/** Consulta estruturada, ou null quando o endereço não permite localizar. */
export function geocodeParams(address: Address): URLSearchParams | null {
  if (!address.street || !address.city_name || !address.uf) return null;
  const number = address.house_number?.match(/^\d+/)?.[0];
  return new URLSearchParams({
    street: [number, address.street].filter(Boolean).join(" "),
    city: address.city_name,
    state: address.uf,
    countrycodes: "br",
    format: "jsonv2",
    limit: "1",
  });
}
