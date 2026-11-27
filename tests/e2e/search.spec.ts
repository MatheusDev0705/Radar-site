import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { expectNoSideScroll, login, shot } from "./helpers";
import { mockOverpass } from "./overpass-fixture";

test("busca, lista, WhatsApp, CSV e bloqueio", async ({ page, context }) => {
  const queries = await mockOverpass(page);
  // O teste não abre o WhatsApp de verdade.
  await context.route("https://wa.me/**", (route) => route.fulfill({ body: "ok" }));
  await login(page);

  await page.goto("/configuracoes");
  await page.getByLabel("Seu nome").fill("Carlos");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Configurações salvas.")).toBeVisible();

  await page.getByRole("link", { name: "Buscar" }).click();
  await page.getByLabel("Cidade", { exact: true }).fill("rio de jan");
  await page.getByRole("button", { name: "Rio de Janeiro (RJ)" }).click();
  await page.getByLabel("Oficina mecânica").check();
  await expectNoSideScroll(page);
  await shot(page, "10-buscar");
  await page.getByRole("button", { name: "Buscar empresas" }).click();

  await expect(page.getByText("OpenStreetMap: 5 encontradas")).toBeVisible();
  expect(queries[0]).toContain('["IBGE:GEOCODIGO"="3304557"]');
  expect(queries[0]).toContain('nwr["shop"="car_repair"](area.search);');
  await expect(page.getByText("Confira no Google antes de mandar mensagem.")).toBeVisible();

  // Com site e rede ficam fora da lista principal.
  const cards = page.getByRole("article");
  await expect(page.getByRole("status").filter({ hasText: "3 empresas" })).toBeVisible();
  await expect(page.getByRole("article", { name: "Mecânica Com Site" })).toHaveCount(0);
  await expect(page.getByRole("article", { name: "Rede Pneus" })).toHaveCount(0);
  // O domínio do e-mail é conferido e não abre.
  await expect(
    page.getByRole("article", { name: "Oficina E-mail" }).getByText("não abriu um site"),
  ).toBeVisible();
  await expect(cards.first()).toHaveAttribute("aria-label", "Oficina do Teste");
  await expectNoSideScroll(page);
  await shot(page, "11-resultados");

  await page.getByRole("tab", { name: "Redes e franquias (1)" }).click();
  await page.getByRole("button", { name: "Não é rede" }).click();
  await page.getByRole("tab", { name: "Empresas" }).click();
  await expect(page.getByRole("article", { name: "Rede Pneus" })).toBeVisible();

  // WhatsApp: mensagem pronta, abertura manual e confirmação.
  const card = page.getByRole("article", { name: "Oficina do Teste" });
  await card.getByRole("button", { name: "WhatsApp" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Mensagem")).toHaveValue(/Carlos[\s\S]*Oficina do Teste[\s\S]*Méier/);
  const link = dialog.getByRole("link", { name: "Abrir WhatsApp" });
  await expect(link).toHaveAttribute("href", /^https:\/\/wa\.me\/5521987654321\?text=/);
  await shot(page, "12-whatsapp");
  const popup = page.waitForEvent("popup");
  await link.click();
  await (await popup).close();
  await dialog.getByRole("button", { name: "Sim, enviei" }).click();
  await expect(dialog.getByText("Envio registrado.")).toBeVisible();
  await dialog.getByRole("button", { name: "Fechar" }).click();
  await expect(card.getByText("CRM: Contatado")).toBeVisible();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /^CSV/ }).click();
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv.startsWith("﻿Nome;Nicho;")).toBe(true);
  expect(csv).toContain("Oficina do Teste;Oficina mecânica;Automotivo;");

  // Tela da empresa.
  await card.getByRole("link", { name: "Oficina do Teste" }).click();
  await expect(page).toHaveURL(/\/empresas\//);
  await expect(page.getByText("CRM: Contatado")).toBeVisible();
  await expectNoSideScroll(page);
  await shot(page, "13-empresa");
  await page.goBack();

  page.on("dialog", (d) => d.accept());
  await page.getByRole("article", { name: "Mecânica Só Redes" }).getByRole("button", { name: "Não quer contato" }).click();
  await expect(page.getByText("Mecânica Só Redes não aparece mais nas buscas.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("article", { name: "Oficina do Teste" })).toBeVisible();
  await expect(page.getByRole("article", { name: "Mecânica Só Redes" })).toHaveCount(0);

  // Histórico reabre sem consultar a Overpass de novo.
  const before = queries.length;
  await page.goto("/buscas");
  await page.getByRole("link", { name: /Rio de Janeiro \(RJ\)/ }).first().click();
  await expect(page.getByRole("article", { name: "Oficina do Teste" })).toBeVisible();
  expect(queries).toHaveLength(before);
});

test("erro da Overpass mostra o que fazer e permite tentar de novo", async ({ page }) => {
  await page.route("https://overpass-api.de/**", (route) =>
    route.fulfill({ status: 400, headers: { "access-control-allow-origin": "*" }, body: "erro" }),
  );
  await login(page);
  await page.goto("/buscar");
  await page.getByLabel("Cidade", { exact: true }).fill("niteroi");
  await page.getByRole("button", { name: "Niterói (RJ)" }).click();
  await page.getByLabel("Borracharia").check();
  await page.getByRole("button", { name: "Buscar empresas" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "recusou a consulta" })).toBeVisible();

  await page.unroute("https://overpass-api.de/**");
  await mockOverpass(page, [{ type: "relation", id: 1 }]);
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByText("OpenStreetMap: 0 encontradas")).toBeVisible();
});
