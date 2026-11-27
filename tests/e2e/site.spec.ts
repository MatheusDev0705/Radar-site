import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { expectNoSideScroll, login, shot } from "./helpers";
import { mockMap } from "./map-fixture";
import { mockOverpass } from "./overpass-fixture";
import { solidPng } from "./png";


test("gerador: cria o site, edita, envia imagem e baixa", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await mockMap(page);
  await context.route("https://www.openstreetmap.org/**", (r) => r.fulfill({ body: "mapa" }));
  await context.route("https://fonts.googleapis.com/**", (r) => r.fulfill({ contentType: "text/css", body: "" }));
  await mockOverpass(page, [
    { type: "relation", id: 1 },
    {
      type: "node", id: 3001, lat: -22.88, lon: -43.29,
      tags: { shop: "car_repair", name: "Garagem Modelo", phone: "21 96666-0001", "addr:street": "Rua do Teste", "addr:suburb": "Inhaúma" },
    },
  ]);
  await login(page);

  await page.goto("/buscar");
  await page.getByLabel("Cidade", { exact: true }).fill("rio de");
  await page.getByRole("button", { name: "Rio de Janeiro (RJ)" }).click();
  await page.getByLabel("Oficina mecânica").check();
  // Força uma consulta nova: outro teste pode ter deixado esta busca em cache.
  await page.getByRole("button", { name: "Buscar empresas" }).click();
  await expect(page.getByRole("status").filter({ hasText: /empresa/ })).toBeVisible();
  if ((await page.getByRole("article", { name: "Garagem Modelo" }).count()) === 0) {
    await page.getByRole("button", { name: "Atualizar" }).click();
  }
  const card = page.getByRole("article", { name: "Garagem Modelo" });
  await card.getByRole("button", { name: "CRM", exact: true }).click();
  await expect(card.getByText("CRM: Novo")).toBeVisible();

  await page.goto("/leads");
  await page.getByRole("link", { name: "Garagem Modelo" }).click();
  await page.getByRole("button", { name: "Criar site" }).click();
  await expect(page).toHaveURL(/\/sites\//);
  await expect(page.getByText("Falta preencher")).toBeVisible();
  await expectNoSideScroll(page);
  await shot(page, "40-editor");

  await page.getByLabel("Título principal").waitFor({ state: "attached" });
  await page.getByText("Textos", { exact: true }).click();
  await page.getByLabel("Título principal").fill("Sua oficina em Inhaúma");
  await page.getByText("Logo e fotos", { exact: true }).click();
  await page.getByLabel("Logo", { exact: true }).setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: solidPng() });
  await expect(page.getByText("Imagem enviada.")).toBeVisible();

  await page.getByRole("button", { name: "Ver site" }).click();
  const frame = page.frameLocator('iframe[title="Pré-visualização do site"]');
  await expect(frame.getByRole("heading", { level: 1 })).toHaveText("Sua oficina em Inhaúma");
  await expect(frame.getByText("Garagem Modelo").first()).toBeVisible();
  await expectNoSideScroll(page);
  await shot(page, "41-previa-celular");
  await page.getByRole("button", { name: "Computador" }).click();
  await expectNoSideScroll(page);

  await page.getByRole("button", { name: "Salvar site" }).click();
  await expect(page.getByText("Site salvo.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Tudo salvo" })).toBeVisible();

  await page.getByText("Baixar ou levar para o Lovable").click();
  const htmlDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "index.html" }).click();
  const file = await htmlDownload;
  expect(file.suggestedFilename()).toBe("index.html");
  const html = await readFile(await file.path(), "utf8");
  expect(html).toContain("Sua oficina em Inhaúma");
  expect(html).toContain("data:image/webp;base64,");
  expect(html).not.toContain("Quero esse site");

  const zipDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: ".zip com imagens" }).click();
  expect((await zipDownload).suggestedFilename()).toBe("garagem-modelo.zip");

  await page.getByRole("button", { name: "Prompt do Lovable" }).click();
  await expect(page.getByLabel("Prompt para o Lovable")).toHaveValue(/Garagem Modelo[\s\S]*Rua do Teste/);
});
