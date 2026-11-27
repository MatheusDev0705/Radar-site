import { expect, type Page } from "@playwright/test";
import { mockOverpass } from "./overpass-fixture";

/** Busca uma oficina inédita em Niterói e a leva até o CRM. Devolve na tela do lead. */
export async function createLead(page: Page, name: string, id: number) {
  await page.unroute("https://overpass-api.de/**");
  await mockOverpass(page, [
    { type: "relation", id: 1 },
    {
      type: "node", id, lat: -22.88 - id / 1e6, lon: -43.1,
      tags: { shop: "car_repair", name, phone: `21 9${String(60000000 + id).slice(0, 8)}`, "addr:street": "Rua do Teste", "addr:suburb": "Centro" },
    },
  ]);
  await page.goto("/buscar");
  await page.getByLabel("Cidade", { exact: true }).fill("nite");
  await page.getByRole("button", { name: "Niterói (RJ)" }).click();
  await page.getByLabel("Oficina mecânica").check();
  await page.getByRole("button", { name: "Buscar empresas" }).click();
  await expect(page.getByRole("status").filter({ hasText: /\d+ empresas?/ })).toBeVisible();
  // Outro teste pode ter deixado esta mesma busca em cache.
  if ((await page.getByRole("article", { name }).count()) === 0) {
    await page.getByRole("button", { name: "Atualizar" }).click();
  }
  const card = page.getByRole("article", { name });
  await card.getByRole("button", { name: "CRM", exact: true }).click();
  await expect(card.getByText("CRM: Novo")).toBeVisible();
  await page.goto("/leads");
  await page.getByRole("link", { name }).click();
  await expect(page.getByLabel("Etapa", { exact: true })).toBeVisible();
}

export async function fillOwner(page: Page) {
  await page.goto("/configuracoes");
  await page.getByLabel("Seu nome").fill("Carlos");
  await page.getByLabel("Seu WhatsApp").fill("21 91111-2222");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Configurações salvas.")).toBeVisible();
}
