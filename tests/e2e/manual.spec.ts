import { expect, test } from "@playwright/test";
import { fillOwner } from "./flow";
import { expectNoSideScroll, login, shot } from "./helpers";

test("adicionar empresa à mão e mandar mensagem", async ({ page }) => {
  await login(page);
  await fillOwner(page);
  await page.goto("/leads");
  await page.getByRole("link", { name: "Adicionar empresa" }).click();

  await page.getByLabel("Nome da empresa").fill("Garagem Anotada");
  await page.getByRole("button", { name: "Adicionar empresa" }).click();
  await expect(page.getByText("Informe o telefone ou o Instagram")).toBeVisible();
  await expect(page.getByLabel("Nome da empresa")).toHaveValue("Garagem Anotada");

  await page.getByLabel("Cidade", { exact: true }).fill("rio de");
  await page.getByRole("button", { name: "Rio de Janeiro (RJ)" }).click();
  await page.getByLabel("Bairro").fill("Inhaúma");
  await page.getByLabel("Telefone ou WhatsApp").fill("21 94444-7000");
  await page.getByLabel(/O que você viu nas avaliações/).fill("Elogiam o atendimento.");
  await expectNoSideScroll(page);
  await shot(page, "90-adicionar");
  await page.getByRole("button", { name: "Adicionar empresa" }).click();

  await expect(page).toHaveURL(/\/leads\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("region", { name: "Notas" }).getByText("Elogiam o atendimento.")).toBeVisible();
  await expect(page.getByText("Fontes: Adicionada por você")).toBeVisible();
  await page.getByRole("button", { name: "WhatsApp" }).click();
  await expect(page.getByRole("dialog").getByLabel("Mensagem")).toHaveValue(/Garagem Anotada[\s\S]*Inhaúma/);
  await page.getByRole("button", { name: "Fechar" }).click();
  await expect(page.getByRole("button", { name: "Criar site" })).toBeVisible();
});
