import { expect, test } from "@playwright/test";
import { createLead } from "./flow";
import { expectNoSideScroll, login, shot } from "./helpers";
import { mockMap } from "./map-fixture";

test("modo noturno alterna, fica salvo e o radar abre o lead", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && /hydrat/i.test(m.text()) && errors.push(m.text()));
  await mockMap(page);
  await page.goto("/entrar");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "light");
  await shot(page, "95-entrar-claro");
  await page.getByRole("button", { name: "Usar modo noturno" }).click();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("button", { name: "Usar modo claro" })).toBeVisible();

  await login(page);
  await createLead(page, "Oficina do Radar", 7001);
  await page.getByLabel("Data da próxima ação").fill("2020-02-02");
  await page.getByRole("button", { name: "Salvar lead" }).click();
  await expect(page.getByText("Lead salvo.")).toBeVisible();
  await expectNoSideScroll(page);
  await shot(page, "96-lead-noite");

  await page.goto("/");
  await expectNoSideScroll(page);
  await page.waitForTimeout(2200);
  await shot(page, "97-inicio-noite");
  await page.getByRole("button", { name: /Ponto do radar: Oficina do Radar, Follow-up/ }).click();
  await expect(page.getByRole("link", { name: "Oficina do Radar" }).first()).toBeVisible();

  await page.getByRole("button", { name: "Usar modo claro" }).click();
  await expect(html).toHaveAttribute("data-theme", "light");
  await page.waitForTimeout(800);
  await shot(page, "98-inicio-claro");
  await page.goto("/buscas");
  await page.getByRole("link", { name: /Niterói/ }).first().click();
  await expect(page.getByRole("article").first()).toBeVisible();
  await shot(page, "99-resultados-claro");
  await page.setViewportSize({ width: 1366, height: 850 });
  await page.goto("/");
  await page.waitForTimeout(2200);
  await shot(page, "99b-inicio-computador");
  await page.getByRole("link", { name: "Leads", exact: true }).click();
  await expect(page).toHaveURL(/\/leads$/);
  expect(errors).toEqual([]);
});
