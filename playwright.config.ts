import { defineConfig } from "@playwright/test";
import { E2E } from "./tests/e2e/env";

const appUrl = `http://localhost:${E2E.appPort}`;
const supabaseUrl = `http://localhost:${E2E.supabasePort}`;
// E2E_PROD=1 testa a versão compilada. Rode "npm run build" depois, pois a
// compilação de teste fica apontando para o simulador.
const production = Boolean(process.env.E2E_PROD);

export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "**/*.spec.ts",
  // O banco simulado é um só, então os testes rodam em sequência.
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  reporter: "list",
  use: {
    baseURL: appUrl,
    // Usa o Edge já instalado no Windows; em outro sistema: E2E_BROWSER=chrome.
    channel: process.env.E2E_BROWSER ?? "msedge",
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "node --import tsx tests/e2e/fake-supabase.ts",
      url: `${supabaseUrl}/saude`,
      timeout: 60_000,
    },
    {
      command: production
        ? `npx next build && npx next start -p ${E2E.appPort}`
        : `npx next dev -p ${E2E.appPort}`,
      url: `${appUrl}/entrar`,
      timeout: 300_000,
      // Valem por cima do .env.local: o teste nunca toca no banco de verdade.
      env: {
        NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: E2E.publishableKey,
        SUPABASE_SECRET_KEY: E2E.secretKey,
        BLOCKLIST_HASH_SECRET: "chave-de-bloqueio-so-para-testes",
        // Vale por cima do dono real que estiver no .env.local.
        OWNER_EMAIL: E2E.email,
        GOOGLE_PLACES_API_KEY: "chave-de-teste",
        GOOGLE_PLACES_URL: `${supabaseUrl}/places`,
        // Os testes nunca consultam os serviços de verdade.
        NOMINATIM_URL: `${supabaseUrl}/nominatim`,
      },
    },
  ],
});
