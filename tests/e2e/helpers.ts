import { expect, type Page } from "@playwright/test";
import { E2E } from "./env";

export async function login(page: Page) {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(E2E.email);
  await page.getByLabel("Senha").fill(E2E.password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Olá");
}

/** Falha se a tela rolar para os lados (largura de celular). */
export async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, `rolagem lateral em ${page.url()}`).toBeLessThanOrEqual(0);
}

/** Salva uma imagem da tela quando a variável E2E_SHOTS aponta uma pasta. */
export async function shot(page: Page, name: string) {
  const folder = process.env.E2E_SHOTS;
  // "initial": por padrão a captura muda o estilo dos campos, e se a tela ainda estiver
  // carregando o React acusa diferença entre o servidor e o navegador.
  if (folder) await page.screenshot({ path: `${folder}/${name}.png`, fullPage: true, caret: "initial" });
}
