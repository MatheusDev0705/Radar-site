import { describe, expect, it } from "vitest";
import { formatPhone, normalizePhone } from "@/lib/phone";

describe("normalizePhone", () => {
  it.each([
    "(21) 98765-4321",
    "+55 21 98765-4321",
    "5521987654321",
    "021 98765-4321",
    "21 9 8765 4321",
  ])("reconhece o celular %s", (raw) => {
    expect(normalizePhone(raw)).toEqual({ national: "21987654321", isMobile: true, inferred: false });
  });

  it.each(["6", "7", "8", "9"])("põe o 9 em número antigo que começa com %s", (first) => {
    expect(normalizePhone(`(21) ${first}765-4321`)).toEqual({
      national: `219${first}7654321`,
      isMobile: true,
      inferred: true,
    });
  });

  it("reconhece telefone fixo", () => {
    expect(normalizePhone("(21) 2591-1234")).toEqual({ national: "2125911234", isMobile: false, inferred: false });
  });

  it("não confunde o DDD 55 com o código do país", () => {
    expect(normalizePhone("(55) 99123-4567")?.national).toBe("55991234567");
    expect(normalizePhone("55 3222-1234")?.national).toBe("5532221234");
    expect(normalizePhone("+55 55 99123-4567")?.national).toBe("55991234567");
  });

  it.each([
    "",
    "1234",
    "(20) 98765-4321", // DDD inexistente
    "(21) 88765-4321", // 9 dígitos sem começar com 9
    "(21) 1765-4321",
    "98765-4321", // sem DDD
    "+1 212 555 0100",
    "0800 123 4567",
  ])("recusa %j", (raw) => {
    expect(normalizePhone(raw)).toBeNull();
  });

  it("formata para exibição", () => {
    expect(formatPhone("21987654321")).toBe("(21) 98765-4321");
    expect(formatPhone("2125911234")).toBe("(21) 2591-1234");
  });
});
