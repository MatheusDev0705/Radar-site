import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { expectNoSideScroll, login, shot } from "./helpers";
import { mockMap } from "./map-fixture";
import { mockOverpass } from "./overpass-fixture";

const bakery = (id: number, name: string) => ({
  type: "node",
  id,
  lat: -22.9 + id / 10000,
  lon: -43.2,
  tags: { shop: "bakery", name, phone: `21 97777-${id}` },
});

test("lead: etapas, kanban, nota, valores, CSV e exclusão", async ({ page }) => {
  await mockMap(page);
  await mockOverpass(page, [{ type: "relation", id: 1 }, bakery(1001, "Padaria Alfa"), bakery(1002, "Padaria Beta")]);
  await login(page);

  await page.goto("/buscar");
  await page.getByLabel("Cidade", { exact: true }).fill("rio de");
  await page.getByRole("button", { name: "Rio de Janeiro (RJ)" }).click();
  await page.getByLabel("Categoria", { exact: true }).selectOption("alimentacao");
  await page.getByLabel("Padaria e confeitaria").check();
  await page.getByRole("button", { name: "Buscar empresas" }).click();
  await expect(page.getByText("OpenStreetMap: 2 encontradas")).toBeVisible();
  await page.getByRole("button", { name: "Adicionar todas ao CRM" }).click();
  await expect(page.getByText("2 empresas adicionadas ao CRM.")).toBeVisible();

  await page.getByRole("link", { name: "Leads", exact: true }).click();
  const alfa = page.getByRole("listitem", { name: "Padaria Alfa" });
  await expect(alfa).toBeVisible();
  await expectNoSideScroll(page);
  await alfa.getByRole("link", { name: "Padaria Alfa" }).click();

  await page.getByLabel("Valor da criação (R$)").fill("900");
  await page.getByLabel("Mensalidade (R$)").fill("80");
  await page.getByLabel("Próxima ação", { exact: true }).fill("Ligar à tarde");
  await page.getByLabel("Data da próxima ação").fill("2020-01-10");
  await page.getByLabel("Tags (separadas por vírgula)").fill("quente, centro");
  await page.getByRole("button", { name: "Salvar lead" }).click();
  await expect(page.getByText("Lead salvo.")).toBeVisible();
  await expect(page.getByText("Ligar à tarde (atrasada desde 10/01/2020)")).toBeVisible();

  await page.getByLabel("Nova nota").fill("Falar com a gerência");
  await page.getByRole("button", { name: "Adicionar nota" }).click();
  const history = page.getByRole("region", { name: "Histórico" });
  await expect(history.getByText("Nota adicionada")).toBeVisible();
  await page.getByLabel("Etapa", { exact: true }).selectOption("respondeu");
  await expect(history.getByText("Status: Novo → Respondeu")).toBeVisible();
  await expectNoSideScroll(page);
  await shot(page, "30-lead");

  // Colunas: arrasta com o mouse.
  await page.setViewportSize({ width: 2400, height: 900 });
  await page.goto("/leads?visao=colunas");
  const column = (name: string) => page.getByRole("region", { name, exact: true });
  await expect(column("Respondeu").getByRole("listitem", { name: "Padaria Alfa" })).toBeVisible();
  // Deixa origem e destino no meio da área: perto da borda ela rola sozinha.
  await column("Respondeu").evaluate((el) => el.scrollIntoView({ inline: "start", block: "nearest" }));
  const handle = page.getByRole("button", { name: "Arrastar Padaria Alfa" });
  const from = (await handle.boundingBox())!;
  const to = (await column("Negociando").boundingBox())!;
  await page.mouse.move(from.x + 10, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(to.x + 100, to.y + 80, { steps: 12 });
  const saved = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/leads"));
  await page.mouse.up();
  await (await saved).finished();
  await expect(column("Negociando").getByRole("listitem", { name: "Padaria Alfa" })).toBeVisible();
  await shot(page, "31-colunas");
  await page.reload();
  await expect(column("Negociando").getByRole("listitem", { name: "Padaria Alfa" })).toBeVisible();

  // No celular, a etapa muda pela lista de opções.
  await page.setViewportSize({ width: 390, height: 844 });
  await expectNoSideScroll(page);
  await shot(page, "32-colunas-celular");
  await page.goto("/leads");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /^CSV/ }).click();
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv).toContain(";Negociando;");

  page.on("dialog", (d) => d.accept());
  await page.getByLabel("Etapa de Padaria Beta").selectOption("nao_contatar");
  await expect(page.getByLabel("Etapa de Padaria Beta")).toBeDisabled();
  await page.getByRole("link", { name: "Padaria Beta" }).click();
  await expect(page.getByRole("button", { name: "WhatsApp" })).toHaveCount(0);

  await page.getByText("Apagar a pedido da empresa").click();
  await page.getByRole("button", { name: "Apagar dados da empresa" }).click();
  await expect(page).toHaveURL(/\/leads$/);
  await expect(page.getByRole("listitem", { name: "Padaria Beta" })).toHaveCount(0);

  // Tira do CRM pela lista; a empresa continua na busca.
  const remove = page.getByRole("button", { name: "Tirar do CRM: Padaria Alfa" });
  await remove.click();
  await expect(page.getByRole("listitem", { name: "Padaria Alfa" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("listitem", { name: "Padaria Alfa" })).toHaveCount(0);

  // Pelo cartão da busca: adiciona de volta e tira de novo.
  await page.goto("/buscas");
  await page.getByRole("link", { name: /Padaria e confeitaria/ }).first().click();
  const card = page.getByRole("article", { name: "Padaria Alfa" });
  await expect(card.getByText(/^CRM:/)).toHaveCount(0);
  await card.getByRole("button", { name: "CRM", exact: true }).click();
  await expect(card.getByText("CRM: Novo")).toBeVisible();
  await expectNoSideScroll(page);
  await remove.click();
  await expect(card.getByText(/^CRM:/)).toHaveCount(0);
  await expect(card.getByRole("button", { name: "CRM", exact: true })).toBeVisible();

  // Pela tela do lead.
  await card.getByRole("button", { name: "CRM", exact: true }).click();
  await expect(card.getByText("CRM: Novo")).toBeVisible();
  await page.reload();
  await card.getByRole("link", { name: "Abrir no CRM" }).click();
  await expect(page.getByLabel("Etapa", { exact: true })).toBeVisible();
  await shot(page, "33-lead-tirar");
  await remove.click();
  await expect(page).toHaveURL(/\/leads$/);
  await expect(page.getByRole("listitem", { name: "Padaria Alfa" })).toHaveCount(0);
});
