import { expect, test } from "@playwright/test";
import { expectNoSideScroll, login, shot } from "./helpers";
import { mockMap } from "./map-fixture";
import { mockOverpass } from "./overpass-fixture";

const shop = (id: number, name: string, lat: number) => ({
  type: "node",
  id,
  lat,
  lon: -43.25,
  tags: { shop: "tyres", name },
});

test("raio no mapa, alternância no celular e cartão do marcador", async ({ page }) => {
  await mockMap(page);
  const queries = await mockOverpass(page, [shop(101, "Borracharia Norte", -22.86), shop(102, "Borracharia Sul", -22.9)]);
  await login(page);

  await page.goto("/buscar");
  await page.getByLabel("Cidade", { exact: true }).fill("rio de");
  await page.getByRole("button", { name: "Rio de Janeiro (RJ)" }).click();
  await page.getByText("Raio no mapa").click();
  await page.getByLabel("Borracharia").check();
  await page.getByRole("button", { name: "Buscar empresas" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Toque no mapa" })).toBeVisible();

  const picker = page.locator(".leaflet-container");
  await expect(page.locator(".leaflet-overlay-pane path")).toBeVisible();
  await picker.click();
  await expectNoSideScroll(page);
  await shot(page, "20-raio");
  await page.getByRole("button", { name: "Buscar empresas" }).click();

  await expect(page.getByText("OpenStreetMap: 2 encontradas")).toBeVisible();
  expect(queries[0]).toMatch(/\(around:2000,-2\d\.\d+,-43\.\d+\)/);

  await expect(page.locator(".leaflet-container")).toHaveCount(0);
  await page.getByRole("button", { name: "Ver mapa" }).click();
  await expect(page.locator("[data-marker]").first()).toBeVisible();
  await expectNoSideScroll(page);
  await page.getByTitle("Borracharia Norte: Sem site").click();
  const panel = page.getByRole("region", { name: "Empresa selecionada" });
  await expect(panel.getByRole("article", { name: "Borracharia Norte" })).toBeVisible();
  await shot(page, "21-mapa");
  await panel.getByRole("button", { name: "CRM", exact: true }).click();
  await expect(panel.getByText("CRM: Novo")).toBeVisible();
  await page.getByLabel("Cor por").selectOption("crm");
  await expect(page.getByTitle("Borracharia Norte: Novo")).toBeVisible();
  await panel.getByRole("button", { name: "Fechar" }).click();

  // No computador, lista e mapa aparecem lado a lado.
  await page.setViewportSize({ width: 1366, height: 800 });
  await expect(page.locator(".leaflet-container")).toBeVisible();
  await expect(page.getByRole("article", { name: "Borracharia Sul" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ver lista" })).toHaveCount(0);
  await shot(page, "22-mapa-computador");
});
