import { expect, test } from "@playwright/test";
import { expectNoSideScroll, login, shot } from "./helpers";

test("sem login, tudo leva para a tela de entrada", async ({ page }) => {
  for (const path of ["/", "/configuracoes", "/nichos"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/entrar$/);
  }
  await expectNoSideScroll(page);
  await shot(page, "01-entrar");

  await page.getByLabel("E-mail").fill("teste@radar.test");
  await page.getByLabel("Senha").fill("errada");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("status")).toHaveText("E-mail ou senha incorretos.");
});

test("login, configurações e nichos", async ({ page }) => {
  await login(page);
  await expectNoSideScroll(page);

  await page.getByRole("link", { name: "Ajustes" }).click();
  await page.getByLabel("Seu nome").fill("Carlos");
  await page.getByLabel("Seu WhatsApp").fill("(21) 2591-1234");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Digite um celular com DDD")).toBeVisible();
  await expect(page.getByLabel("Seu nome")).toHaveValue("Carlos");

  await page.getByLabel("Seu WhatsApp").fill("21 98765-4321");
  await page.getByLabel("Preço de criação (R$)").fill("800");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Configurações salvas.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Seu WhatsApp")).toHaveValue("(21) 98765-4321");
  await expect(page.getByLabel("Preço de criação (R$)")).toHaveValue("800,00");
  await expectNoSideScroll(page);
  await shot(page, "02-configuracoes");

  await page.getByRole("link", { name: "Nichos" }).first().click();
  await expect(page.getByRole("heading", { name: "Automotivo" })).toBeVisible();
  await expectNoSideScroll(page);
  await page.getByRole("link", { name: "Oficina mecânica" }).click();
  const first = page.getByLabel("Mensagem 1");
  const original = await first.inputValue();
  await first.fill("Oi, sem despedida");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Diga quem você é")).toBeVisible();
  await first.fill(`Minha versão. ${original}`);
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Salvo.", { exact: true })).toBeVisible();
  await expectNoSideScroll(page);
  await shot(page, "03-nicho");
  await page.getByRole("button", { name: "Voltar ao texto padrão" }).click();
  await expect(first).toHaveValue(original);

  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/entrar$/);
});
