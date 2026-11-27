import type { Page } from "@playwright/test";

const shop = (id: number, name: string, tags: Record<string, string> = {}, lat = -22.89) => ({
  type: "node",
  id,
  lat,
  lon: -43.28,
  tags: { shop: "car_repair", name, ...tags },
});

export const ELEMENTS = [
  // Confirma que o município foi achado.
  { type: "relation", id: 2697338 },
  shop(1, "Oficina do Teste", { phone: "21 98765-4321", "addr:street": "Rua das Flores", "addr:suburb": "Méier" }),
  shop(2, "Mecânica Só Redes", { "contact:instagram": "soredes" }, -22.88),
  shop(3, "Mecânica Com Site", { website: "https://comsite.example" }, -22.87),
  shop(4, "Rede Pneus", { brand: "Rede Pneus" }, -22.86),
  shop(5, "Oficina E-mail", { email: "contato@dominio-que-nao-existe.test" }, -22.85),
];

/** Troca a Overpass por uma resposta fixa. A primeira chamada falha, como na vida real. */
export async function mockOverpass(page: Page, elements: unknown[] = ELEMENTS) {
  const queries: string[] = [];
  await page.route("https://overpass-api.de/**", async (route) => {
    queries.push(new URLSearchParams(route.request().postData() ?? "").get("data") ?? "");
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({ elements }),
    });
  });
  return queries;
}
