import { expect, test } from "@playwright/test";
import { expectNoSideScroll, login, shot } from "./helpers";
import { mockMap } from "./map-fixture";
import { mockOverpass } from "./overpass-fixture";

test("fonte CNPJ: liga, busca no estado, contador e localização no mapa", async ({ page }) => {
  await mockMap(page);
  await mockOverpass(page, [{ type: "relation", id: 1 }]);
  await login(page);

  await page.goto("/configuracoes");
  await page.getByLabel("CNPJ da Receita Federal").check();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Configurações salvas.")).toBeVisible();

  await page.goto("/buscar");
  await page.getByText("Estado inteiro").click();
  await page.getByLabel("Categoria", { exact: true }).selectOption("pets");
  await page.getByLabel("Pet shop").check();
  await expectNoSideScroll(page);
  await page.getByRole("button", { name: "Buscar empresas" }).click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Estado: RJ");
  await expect(page.getByText("CNPJ (Receita): 2 encontradas")).toBeVisible();
  const first = page.getByRole("article", { name: "Pet Feliz" });
  await expect(first.getByText("Niterói")).toBeVisible();
  await expect(first.getByRole("button", { name: "WhatsApp" })).toBeVisible();

  // Telefone de contador: WhatsApp escondido até você pedir.
  const accountant = page.getByRole("article", { name: "Bicho Bom" });
  await expect(accountant.getByRole("button", { name: "WhatsApp", exact: true })).toHaveCount(0);
  await expect(accountant.getByText("provável contador").first()).toBeVisible();
  await accountant.getByRole("button", { name: /Mostrar WhatsApp/ }).click();
  await expect(accountant.getByRole("button", { name: "WhatsApp", exact: true })).toBeVisible();
  await expectNoSideScroll(page);

  // Sem coordenada vinda da Receita: o mapa localiza poucas por vez.
  await page.getByRole("button", { name: "Ver mapa" }).click();
  await expect(page.locator("[data-marker], .marker-cluster").first()).toBeVisible();
  await expect(page.getByText("sem coordenada")).toHaveCount(0, { timeout: 30_000 });
  await shot(page, "70-cnpj-mapa");

  // Cidade com as duas fontes.
  await page.goto("/buscar");
  await page.getByLabel("Cidade", { exact: true }).fill("niteroi");
  await page.getByRole("button", { name: "Niterói (RJ)" }).click();
  await page.getByLabel("Categoria", { exact: true }).selectOption("pets");
  await page.getByLabel("Pet shop").check();
  await page.getByRole("button", { name: "Buscar empresas" }).click();
  await expect(page.getByText("CNPJ (Receita): 1 encontrada")).toBeVisible();
  await expect(page.getByText("OpenStreetMap: 0 encontradas")).toBeVisible();

  await page.goto("/configuracoes");
  await page.getByLabel("CNPJ da Receita Federal").uncheck();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Configurações salvas.")).toBeVisible();
});
