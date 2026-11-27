import { expect, test, type Browser } from "@playwright/test";
import { createLead, fillOwner } from "./flow";
import { expectNoSideScroll, login, shot } from "./helpers";
import { mockMap } from "./map-fixture";

const PHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

/** Um visitante sem login. */
async function visitor(browser: Browser, userAgent: string) {
  const context = await browser.newContext({ userAgent, viewport: { width: 390, height: 844 } });
  await context.route(/openstreetmap\.org|fonts\.googleapis\.com/, (r) => r.fulfill({ contentType: "text/css", body: "" }));
  await context.route("https://wa.me/**", (r) => r.fulfill({ body: "ok" }));
  const page = await context.newPage();
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  return { context, page, problems };
}

test("prévia pública: contador ignora o dono e robôs", async ({ page, browser }) => {
  await mockMap(page);
  await page.context().route(/openstreetmap\.org\/export|fonts\.googleapis\.com/, (r) => r.fulfill({ contentType: "text/css", body: "" }));
  await login(page);
  await fillOwner(page);
  await createLead(page, "Mecânica da Prévia", 4001);
  await page.getByRole("button", { name: "Criar site" }).click();
  await expect(page).toHaveURL(/\/sites\//);
  const editor = page.url();

  const panel = page.getByRole("region", { name: "Link de prévia" });
  await panel.getByRole("button", { name: "Publicar prévia" }).click();
  const url = (await panel.getByText(/\/p\/[0-9a-f]{20}$/).textContent())!;
  await expectNoSideScroll(page);

  // O dono abre: a página aparece, mas nada conta.
  await page.goto(url);
  await expect(page.getByText("Prévia feita por Carlos")).toBeVisible();

  // Robô do WhatsApp montando a miniatura: nem roda script, e o envio direto é ignorado.
  const bot = await browser.newContext({ userAgent: "WhatsApp/2.23.20.0 A" });
  const response = await bot.request.get(url);
  expect(response.status()).toBe(200);
  expect(response.headers()["x-robots-tag"]).toContain("noindex");
  expect(await response.text()).toContain('property="og:title"');
  await bot.request.post(url.replace("/p/", "/api/p/"), { data: '{"kind":"visit"}' });
  await bot.close();

  // Um visitante de verdade visita e clica.
  const client = await visitor(browser, PHONE);
  const counted = client.page.waitForResponse((r) => r.url().includes("/api/p/"));
  await client.page.goto(url);
  expect((await counted).status()).toBe(204);
  await expectNoSideScroll(client.page);
  await shot(client.page, "50-previa-publica");

  // O formulário do site monta a mensagem.
  await client.page.getByText("Barulho no freio").click();
  await client.page.getByLabel("Modelo e ano do carro").fill("Onix 2019");
  const form = client.page.waitForEvent("popup");
  await client.page.getByRole("button", { name: "Pedir orçamento no WhatsApp" }).click();
  const conversation = await form;
  await conversation.waitForURL(/wa\.me/);
  expect(decodeURIComponent(conversation.url())).toContain("Onix 2019. O que está acontecendo: barulho no freio.");
  await conversation.close();

  const clicked = client.page.waitForResponse((r) => r.url().includes("/api/p/"));
  const want = client.page.getByRole("link", { name: "Quero esse site" });
  await expect(want).toHaveAttribute("href", /^https:\/\/wa\.me\/5521911112222\?text=/);
  const popup = client.page.waitForEvent("popup");
  await want.click();
  await (await popup).close();
  await clicked;
  expect(client.problems.filter((p) => p.includes("Content Security Policy"))).toEqual([]);
  await client.context.close();

  await page.goto(editor);
  const stats = page.getByLabel("Contador da prévia");
  await expect(stats.locator("div").filter({ hasText: "Visitas" }).locator("dd")).toHaveText("1");
  await expect(stats.locator("div").filter({ hasText: "Cliques" }).locator("dd")).toHaveText("1");
  await expectNoSideScroll(page);

  await page.getByRole("link", { name: "Voltar ao lead" }).click();
  const history = page.getByRole("region", { name: "Histórico" });
  await expect(history.getByText("Prévia criada")).toBeVisible();
  await expect(history.getByText("Prévia aberta")).toBeVisible();
  await expect(history.getByText("Clicou em “Quero esse site”")).toBeVisible();

  // A mensagem de WhatsApp passa a levar o link.
  await page.getByRole("button", { name: "WhatsApp" }).click();
  await expect(page.getByRole("dialog").getByLabel("Mensagem")).toHaveValue(new RegExp(url.replace(/[/.]/g, "\\$&")));
  await page.getByRole("button", { name: "Fechar" }).click();

  await page.goto(editor);
  // Espera a página ficar interativa antes de clicar.
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Desativar" }).click();
  await expect(page.getByText("O link está desligado ou vencido.")).toBeVisible();
  const gone = await visitor(browser, PHONE);
  expect((await gone.page.goto(url))!.status()).toBe(404);
  await gone.context.close();
});
