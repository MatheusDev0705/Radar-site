import type { Page } from "@playwright/test";

const BLANK_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==",
  "base64",
);

/** Imagens do mapa e contorno do IBGE fixos: os testes não usam a internet. */
export async function mockMap(page: Page) {
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.fulfill({ contentType: "image/png", body: BLANK_PNG }),
  );
  await page.route("**/api/municipios/*/limite", (route) =>
    route.fulfill({
      json: {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: {},
            geometry: {
              type: "Polygon",
              coordinates: [[[-43.4, -23], [-43.1, -23], [-43.1, -22.75], [-43.4, -22.75], [-43.4, -23]]],
            },
          },
        ],
      },
    }),
  );
}
