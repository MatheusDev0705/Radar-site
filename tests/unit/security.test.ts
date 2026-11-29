import { describe, expect, it } from "vitest";
import { isPublicAddress } from "@/lib/net";
import { appCsp, clientAddress, createLimiter, isOwner, readLimited, sessionCookie } from "@/lib/security";
import { defaultContent } from "@/lib/site/defaults";
import { renderSite } from "@/lib/site/render";
import { siteContentSchema } from "@/lib/site/types";
import { NICHES, business } from "./factory";

describe("só o dono usa o sistema", () => {
  it("aceita o e-mail do dono, sem ligar para maiúsculas", () => {
    expect(isOwner("Dono@Exemplo.com ", "dono@exemplo.com")).toBe(true);
  });

  it("recusa outra conta e conta sem e-mail", () => {
    expect(isOwner("intruso@exemplo.com", "dono@exemplo.com")).toBe(false);
    expect(isOwner(undefined, "dono@exemplo.com")).toBe(false);
    expect(isOwner("", "dono@exemplo.com")).toBe(false);
  });

  it("sem a variável preenchida, não restringe no computador de quem desenvolve", () => {
    expect(isOwner("qualquer@exemplo.com", "", false)).toBe(true);
  });

  it("sem a variável preenchida, ninguém entra no sistema compilado ou publicado", () => {
    expect(isOwner("qualquer@exemplo.com", "", true)).toBe(false);
    expect(isOwner("qualquer@exemplo.com", "   ", true)).toBe(false);
  });
});

describe("limite de tentativas", () => {
  it("libera até o limite e volta a liberar quando a janela passa", () => {
    const limiter = createLimiter(3, 1000);
    expect([1, 2, 3, 4].map(() => limiter.take("a", 0))).toEqual([true, true, true, false]);
    expect(limiter.blocked("a", 500)).toBe(true);
    expect(limiter.take("b", 500)).toBe(true);
    expect(limiter.blocked("a", 1000)).toBe(false);
    expect(limiter.take("a", 1000)).toBe(true);
  });

  it("zera uma chave e não cresce sem fim", () => {
    const limiter = createLimiter(1, 1000, 2);
    limiter.take("a", 0);
    limiter.clear("a");
    expect(limiter.take("a", 0)).toBe(true);
    limiter.take("b", 0);
    limiter.take("c", 0); // passa do número de chaves: a mais antiga sai
    expect(limiter.blocked("a", 0)).toBe(false);
    expect(limiter.blocked("c", 0)).toBe(true);
  });

  it("usa o primeiro endereço informado", () => {
    expect(clientAddress(new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }))).toBe("203.0.113.9");
    expect(clientAddress(new Headers())).toBe("?");
  });
});

describe("tamanho dos pedidos", () => {
  const post = (body: BodyInit) =>
    new Request("http://radar.test", { method: "POST", body, duplex: "half" } as RequestInit);

  it("lê o que cabe", async () => {
    const bytes = await readLimited(post("olá"), 10);
    expect(new TextDecoder().decode(bytes!)).toBe("olá");
  });

  it("recusa o que passa do limite, mesmo sem tamanho declarado", async () => {
    expect(await readLimited(post("x".repeat(11)), 10)).toBeNull();
    let sent = 0;
    const endless = new ReadableStream<Uint8Array>({
      pull(controller) {
        sent++;
        controller.enqueue(new Uint8Array(1000));
      },
    });
    expect(await readLimited(post(endless), 5000)).toBeNull();
    expect(sent).toBeLessThan(20); // parou de ler
  });
});

describe("cabeçalhos", () => {
  const csp = (development: boolean) =>
    appCsp({ nonce: "abc", hashes: ["h1"], supabaseOrigin: "https://x.supabase.co", development });

  it("só roda scripts marcados ou conhecidos", () => {
    const policy = csp(false);
    expect(policy).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic' 'sha256-h1';");
    expect(policy).not.toContain("unsafe-eval");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("object-src 'none'");
    expect(csp(true)).toContain("'unsafe-eval'");
  });

  it("protege o cookie de sessão", () => {
    expect(sessionCookie({ maxAge: 10, httpOnly: false }, "https")).toEqual({
      maxAge: 10, httpOnly: true, sameSite: "lax", secure: true,
    });
    expect(sessionCookie({}, "http").secure).toBe(false);
  });
});

describe("endereços que o servidor não acessa", () => {
  it.each([
    "127.0.0.1", "10.1.2.3", "192.168.0.1", "172.20.0.1", "169.254.169.254", "0.0.0.0",
    "::1", "::ffff:127.0.0.1", "fe80::1", "fd00::1", "64:ff9b::7f00:1",
  ])("recusa %s", (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it("aceita um endereço público", () => {
    expect(isPublicAddress("8.8.8.8")).toBe(true);
  });
});

describe("texto malicioso no site gerado", () => {
  const niche = NICHES.find((n) => n.slug === "oficina-mecanica")!;
  const attack = `"><img src=x onerror=a()></script><script>a()</script>'`;

  it("nunca vira código na página", () => {
    const base = siteContentSchema.parse(
      defaultContent({
        business: business({ name: "Oficina", neighborhood: "Pilares" }),
        city: { name: "Rio de Janeiro", uf: "RJ" },
        niche: { slug: niche.slug, name: niche.name, services: niche.services, siteTemplate: "oficina" },
      }),
    );
    const short = attack.slice(0, 60);
    const content = {
      ...base,
      name: attack, neighborhood: attack, city: attack, address: attack, email: attack,
      instagram: `javascript:a()//${attack}`.slice(0, 200), facebook: attack,
      headline: attack, subheadline: attack, about: attack, nicheName: short,
      form: {
        title: short, help: attack, options: [short], listLabel: short,
        fieldLabel: short, fieldPlaceholder: short, button: short.slice(0, 50),
      },
      services: [{ name: attack, description: attack }],
      steps: [{ title: short, text: attack }],
      hours: [{ days: short, time: short }],
      sections: { services: true, steps: true, about: true, gallery: true, visit: true, map: true },
    };
    const html = renderSite(content, {
      assets: { logo: null, photos: [] },
      preview: { ownerName: attack, ownerWhatsapp: "21987654321", trackUrl: "/api/p/x" },
    });
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<script>a()");
    expect(html).not.toContain('href="javascript:');
    // Só os dois scripts do sistema.
    expect(html.match(/<script>/g)).toHaveLength(2);
  });
});
