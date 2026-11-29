// Roda por último ("zz"): usa as buscas, os leads e os sites criados pelos outros testes.
import { expect, test } from "@playwright/test";
import { login } from "./helpers";
import { mockMap } from "./map-fixture";

test("sem login: cabeçalhos, pedidos recusados e limite de senha errada", async ({ page, request }) => {
  const entry = await request.get("/entrar");
  const headers = entry.headers();
  expect(headers["content-security-policy"]).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["permissions-policy"]).toContain("camera=()");
  expect(headers["x-powered-by"]).toBeUndefined();
  // Cada acesso sorteia uma marca nova.
  const again = (await request.get("/entrar")).headers()["content-security-policy"];
  expect(again).not.toBe(headers["content-security-policy"]);

  for (const path of ["/api/searches", "/api/geocode"]) {
    expect((await request.post(path, { data: {} })).status(), path).toBe(401);
  }
  expect((await request.get("/api/municipios?uf=RJ&q=rio")).status()).toBe(401);

  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill("intruso@radar.test");
  const attempt = async (expected: RegExp) => {
    await page.getByLabel("Senha").fill("errada");
    const sent = page.waitForResponse((r) => r.request().method() === "POST");
    await page.getByRole("button", { name: "Entrar" }).click();
    await sent;
    await expect(page.getByRole("status")).toHaveText(expected);
  };
  for (let i = 0; i < 5; i++) await attempt(/E-mail ou senha incorretos\./);
  await attempt(/Muitas tentativas/);
});

test("logado: cookie protegido, corpo grande recusado e nenhuma tela quebra a política", async ({ page }) => {
  const violations: string[] = [];
  page.on("console", (m) => {
    if (/Content Security Policy|CSP violada/i.test(m.text())) violations.push(m.text().slice(0, 200));
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) =>
      console.error(`CSP violada: ${e.violatedDirective} ${e.blockedURI} ${location.pathname}`),
    );
  });
  await mockMap(page);
  await page.context().route(/openstreetmap\.org\/export|fonts\.googleapis\.com/, (r) =>
    r.fulfill({ contentType: "text/css", body: "" }),
  );
  await login(page);

  const cookies = (await page.context().cookies()).filter((c) => c.name.startsWith("sb-"));
  expect(cookies.length).toBeGreaterThan(0);
  for (const cookie of cookies) expect(cookie, cookie.name).toMatchObject({ httpOnly: true, sameSite: "Lax" });
  expect(await page.evaluate(() => document.cookie)).not.toContain("sb-");

  const big = await page.request.post("/api/searches", { data: { x: "a".repeat(200_000) } });
  expect(big.status()).toBe(413);
  // Um formulário de outro site não consegue mandar JSON: o tipo é recusado.
  const form = await page.request.post("/api/searches", {
    headers: { "content-type": "text/plain" },
    data: "{}",
  });
  expect(form.status()).toBe(415);

  for (const path of ["/", "/buscar", "/buscas", "/leads", "/leads?visao=colunas", "/nichos", "/configuracoes", "/nao-existe"]) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
  }
  await page.goto("/buscas");
  await page.locator("main li a").first().click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // Editor do site: a prévia ao vivo roda dentro de um quadro e herda a política.
  await page.goto("/leads");
  const leads = await page.locator("main li h3 a").evaluateAll((links) => links.map((a) => a.getAttribute("href")!));
  let opened = false;
  for (const href of leads) {
    await page.goto(href);
    const editor = page.locator('a[href^="/sites/"]');
    if ((await editor.count()) === 0) continue;
    await editor.first().click();
    await page.getByRole("button", { name: "Ver site" }).first().click();
    const frame = page.frameLocator('iframe[title="Pré-visualização do site"]');
    await expect(frame.locator("body")).not.toBeEmpty();
    await page.waitForTimeout(800);
    opened = true;
    break;
  }
  expect(opened, "nenhum lead com site para conferir").toBe(true);
  expect(violations).toEqual([]);
});
