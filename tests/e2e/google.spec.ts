import { expect, test } from "@playwright/test";
import { createLead } from "./flow";
import { expectNoSideScroll, login, shot } from "./helpers";
import { mockMap } from "./map-fixture";

test("Google Places: desligado por padrão, mostra o resultado e conta o uso", async ({ page }) => {
  await mockMap(page);
  await login(page);
  await createLead(page, "Oficina do Google", 6001);
  const check = page.getByRole("button", { name: "Conferir no Google" });
  await expect(check).toHaveCount(0);
  const lead = page.url();

  await page.goto("/configuracoes");
  await page.getByLabel("Google Places (conferência de uma empresa por vez)").check();
  await page.getByLabel("Limite de chamadas por dia").fill("1");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Configurações salvas.")).toBeVisible();

  await page.goto(lead);
  await page.waitForLoadState("networkidle");
  await check.click();
  const panel = page.getByRole("region", { name: "Conferência no Google" });
  await expect(panel.getByText("Resultado Simulado")).toBeVisible();
  await expect(panel.getByText("Google Maps", { exact: true })).toBeVisible();
  await panel.getByRole("button", { name: "É esta empresa" }).click();
  await expect(panel.getByRole("button", { name: "Vinculada" })).toBeVisible();
  await expectNoSideScroll(page);
  await shot(page, "80-google");

  await check.click();
  await expect(panel.getByRole("alert")).toContainText("Limite de hoje atingido");
  await page.goto("/configuracoes");
  await expect(page.getByText("Usadas hoje: 1")).toBeVisible();
  await page.getByLabel("Google Places (conferência de uma empresa por vez)").uncheck();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Configurações salvas.")).toBeVisible();
});
