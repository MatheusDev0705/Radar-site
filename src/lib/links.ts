import { formatAddress, type Business } from "./business";

type Linkable = Pick<
  Business,
  "name" | "street" | "house_number" | "complement" | "neighborhood" | "google_place_id"
>;

const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(" ");

/** Só links para abrir à mão. O sistema não faz scraping do Google nem do Instagram. */
export function searchLinks(business: Linkable, city: string) {
  const q = encodeURIComponent;
  return {
    maps: `https://www.google.com/maps/search/?api=1&query=${q(
      join(business.name, formatAddress(business), city),
    )}${business.google_place_id ? `&query_place_id=${q(business.google_place_id)}` : ""}`,
    google: `https://www.google.com/search?q=${q(join(business.name, business.neighborhood, city))}`,
    instagram: `https://www.google.com/search?q=${q(
      `site:instagram.com "${business.name.replace(/"/g, "")}" ${city}`,
    )}`,
  };
}

export function whatsappUrl(national: string, text: string): string {
  return `https://wa.me/55${national}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
