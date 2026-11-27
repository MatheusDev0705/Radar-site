import { expect, test } from "@playwright/test";
import { createLead, fillOwner } from "./flow";
import { expectNoSideScroll, login, shot } from "./helpers";
import { mockMap } from "./map-fixture";

const PHONE =
  "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36";

/** O caminho principal pedido na especificação, de ponta a ponta. */
test("login → busca → CRM → site → prévia → contador → clique no painel", async ({ page, browser }) => {
  await mockMap(page);
  await page.context().route(/openstreetmap\.org\/export|fonts\.googleapis\.com/, (r) =>
    r.fulfill({ contentType: "text/css", body: "" }),
  );
  await login(page);
  await fillOwner(page);
  await createLead(page, "Oficina Fim a Fim", 5001);

  await page.getByRole("button", { name: "Criar site" }).click();
  const panel = page.getByRole("region", { name: "Link de prévia" });
  await panel.getByRole("button", { name: "Publicar prévia" }).click();
  const url = (await panel.getByText(/\/p\/[0-9a-f]{20}$/).textContent())!;

  const client = await browser.newContext({ userAgent: PHONE, viewport: { width: 390, height: 844 } });
  await client.route(/openstreetmap\.org|fonts\.googleapis\.com/, (r) => r.fulfill({ contentType: "text/css", body: "" }));
  await client.route("https://wa.me/**", (r) => r.fulfill({ body: "ok" }));
  const visit = await client.newPage();
  const counted = visit.waitForResponse((r) => r.url().includes("/api/p/"));
  await visit.goto(url);
  await counted;
  const clicked = visit.waitForResponse((r) => r.url().includes("/api/p/"));
  const popup = visit.waitForEvent("popup");
  await visit.getByRole("link", { name: "Quero esse site" }).click();
  await (await popup).close();
  await clicked;
  await client.close();

  await page.goto("/");
  const waiting = page.getByRole("region", { name: /Esperando sua resposta/ });
  const alert = waiting.getByRole("listitem").filter({ hasText: "Oficina Fim a Fim" });
  await expect(alert.getByText("Clicou em “Quero esse site”")).toBeVisible();
  await expect(page.getByRole("region", { name: "Prévias no período" }).getByText("Visitas", { exact: true })).toBeVisible();
  await expectNoSideScroll(page);
  await shot(page, "60-painel");

  await page.waitForLoadState("networkidle");
  await alert.getByRole("button", { name: "Já vi" }).click();
  await expect(alert).toHaveCount(0);

  const goal = page.getByRole("region", { name: "Faturamento do mês" });
  await goal.getByText("Editar meta").click();
  await goal.getByLabel("Meta do mês (R$)").fill("2.000");
  await goal.getByRole("button", { name: "Salvar meta" }).click();
  await expect(goal.getByText(/da meta de R\$\s2\.000,00/)).toBeVisible();

  // Fecha a venda e confere o faturamento.
  await waiting.page().goto("/leads");
  await page.getByRole("link", { name: "Oficina Fim a Fim" }).click();
  await page.getByLabel("Valor da criação (R$)").fill("1.000");
  await page.getByLabel("Mensalidade (R$)").fill("100");
  await page.getByRole("button", { name: "Salvar lead" }).click();
  await expect(page.getByText("Lead salvo.")).toBeVisible();
  await page.getByLabel("Etapa", { exact: true }).selectOption("fechado");
  await expect(page.getByRole("region", { name: "Histórico" }).getByText("→ Fechado")).toBeVisible();
  await page.goto("/?periodo=tudo");
  await expect(page.getByRole("region", { name: "Faturamento do mês" }).getByText(/Criações fechadas no mês \([1-9]/)).toBeVisible();
  await expectNoSideScroll(page);
});
