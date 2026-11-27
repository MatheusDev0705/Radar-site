import { beforeAll, describe, expect, it } from "vitest";
import { FIELD_MASK, parsePlaces, searchBody } from "@/lib/google";
import { searchLinks } from "@/lib/links";
import { createTestDb } from "../support/db";
import { business } from "./factory";

describe("Google Places", () => {
  it("pede só os campos necessários", () => {
    expect(FIELD_MASK).not.toContain(" ");
    expect(FIELD_MASK.split(",")).toContain("places.websiteUri");
    expect(FIELD_MASK).not.toMatch(/location|reviews|photos|\*/);
    expect(searchBody(["Oficina", null, "Rio"])).toMatchObject({ textQuery: "Oficina, Rio", regionCode: "BR", pageSize: 3 });
  });

  it("lê a resposta e descarta endereços que não são http", () => {
    const [place] = parsePlaces({ places: [{ id: "abc", websiteUri: "javascript:alert(1)", businessStatus: "CLOSED_PERMANENTLY" }] });
    expect(place).toMatchObject({ placeId: "abc", website: null, status: "Fechada", rating: null });
    expect(parsePlaces({})).toEqual([]);
  });

  it("usa o lugar confirmado no link do Maps", () => {
    expect(searchLinks(business({ google_place_id: "ChIJ123" }), "Rio").maps).toContain("&query_place_id=ChIJ123");
    expect(searchLinks(business(), "Rio").maps).not.toContain("query_place_id");
  });

  describe("limite diário", () => {
    const USER = "00000000-0000-0000-0000-00000000000a";
    let ctx: Awaited<ReturnType<typeof createTestDb>>;
    const take = async () =>
      (await ctx.as<{ r: boolean }>(USER, "select take_google_quota() as r"))[0].r;

    beforeAll(async () => {
      ctx = await createTestDb();
      await ctx.createUser(USER);
      await ctx.as(USER, "insert into profiles (user_id) values ($1)", [USER]);
    });

    it("vem desligado e para no limite", async () => {
      expect(await take()).toBe(false);
      await ctx.as(USER, "update profiles set source_google_enabled = true, google_daily_limit = 2");
      expect([await take(), await take(), await take()]).toEqual([true, true, false]);
      const [usage] = await ctx.as<{ calls: number }>(USER, "select calls from api_usage");
      expect(usage.calls).toBe(2);
      await expect(ctx.as(USER, "update api_usage set calls = 0")).rejects.toThrow(/permission denied/);
      await expect(ctx.as(null, "select take_google_quota()")).rejects.toThrow(/permission denied/);
    });
  });
});
