import { describe, expect, it } from "vitest";
import brands from "@data/redes.json";
import publicBrands from "@data/redes-nsi.json";
import { createChainDetector } from "@/lib/chains";
import { matchNiches } from "@/lib/niche-match";
import { isPublicAddress } from "@/lib/net";
import { toCandidate } from "@/lib/osm-candidate";
import { classifySite } from "@/lib/site-class";
import { NICHES, node } from "./factory";

describe("classificação de site", () => {
  const classify = (input: Partial<Parameters<typeof classifySite>[0]>) =>
    classifySite({ website: null, links: [], email: null, ...input }).siteClass;

  it("sem site quando nada indica site", () => {
    expect(classify({})).toBe("none");
    expect(classify({ email: "loja@gmail.com" })).toBe("none");
    expect(classify({ email: "loja@yahoo.com.br" })).toBe("none");
  });

  it.each([
    "https://instagram.com/loja",
    "www.facebook.com/loja",
    "linktr.ee/loja",
    "https://wa.me/5521987654321",
    "https://api.whatsapp.com/send?phone=5521987654321",
    "https://www.ifood.com.br/delivery/rj/loja",
    "https://loja.booksy.com/",
  ])("só redes: %s, mesmo no campo de site", (website) => {
    expect(classify({ website })).toBe("social");
  });

  it("tem site com domínio próprio, mesmo havendo rede", () => {
    expect(classify({ website: "oficinadoze.com.br", links: ["https://instagram.com/x"] })).toBe("site");
  });

  it("não confunde domínio parecido com rede social", () => {
    expect(classify({ website: "https://meuinstagram.com.br" })).toBe("site");
  });

  it("verificar quando o e-mail tem domínio próprio, e o resultado decide", () => {
    const email = "contato@oficinadoze.com.br";
    expect(classify({ email })).toBe("verify");
    expect(classify({ email, links: ["https://instagram.com/x"] })).toBe("verify");
    expect(classify({ email, domainOpensSite: true })).toBe("site");
    expect(classify({ email, domainOpensSite: false })).toBe("none");
    expect(classify({ email, domainOpensSite: false, links: ["https://fb.com/x"] })).toBe("social");
  });
});

describe("endereços internos", () => {
  it.each(["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.0.10", "169.254.169.254", "0.0.0.0", "::1", "fe80::1", "fd00::1", "::ffff:127.0.0.1", "2002:7f00:1::", "texto"])(
    "recusa %s",
    (ip) => expect(isPublicAddress(ip)).toBe(false),
  );
  it.each(["8.8.8.8", "200.147.3.157", "2606:4700::1111"])("aceita %s", (ip) =>
    expect(isPublicAddress(ip)).toBe(true),
  );
});

describe("nicho de um elemento do OSM", () => {
  const match = (tags: Record<string, string>) => matchNiches(tags, NICHES);

  it("separa quem usa a mesma tag pelo nome", () => {
    expect(match({ shop: "car_repair", name: "Oficina do Zé" })).toEqual(["oficina-mecanica"]);
    expect(match({ shop: "car_repair", name: "Auto Elétrica Silva" })).toEqual(["auto-eletrica"]);
    expect(match({ shop: "car_repair", name: "Lanternagem do João" })).toEqual(["funilaria-pintura"]);
    expect(match({ shop: "hairdresser", name: "Barbearia Central" })).toEqual(["barbearia"]);
    expect(match({ shop: "hairdresser", hairdresser: "barber", name: "Seu Zé" })).toEqual(["barbearia"]);
    expect(match({ shop: "beauty", name: "Studio de Sobrancelhas" })).toEqual(["sobrancelha-cilios"]);
  });

  it("mantém no nicho geral quando o nome diz os dois", () => {
    expect(match({ shop: "car_repair", name: "Funilaria e Mecânica Silva" })).toEqual([
      "funilaria-pintura",
      "oficina-mecanica",
    ]);
  });

  it("entende valores em lista e seletores sem tag fixa", () => {
    expect(match({ amenity: "restaurant", cuisine: "italian;pizza", name: "Bella" })).toEqual(["pizzaria"]);
    expect(match({ office: "company", name: "Despachante Rio" })).toEqual(["despachante"]);
    expect(match({ highway: "bus_stop", name: "Ponto" })).toEqual([]);
  });
});

describe("conversão do OSM", () => {
  it("lê telefones, redes, endereço e ignora órgão público", () => {
    const candidate = toCandidate(
      node({
        shop: "car_repair",
        name: "Oficina X",
        phone: "+55 21 2591-1234; +55 21 98765-4321",
        "contact:instagram": "@oficinax",
        website: "https://facebook.com/oficinax",
        "addr:street": "Rua B",
        "addr:suburb": "Pilares",
      }),
      NICHES,
    )!;
    expect(candidate.phones.map((p) => p.national)).toEqual(["21987654321", "2125911234"]);
    expect(candidate.website).toBeNull();
    expect(candidate.links).toEqual(["https://facebook.com/oficinax", "https://www.instagram.com/oficinax"]);
    expect(candidate.neighborhood).toBe("Pilares");
    expect(toCandidate(node({ amenity: "kindergarten", name: "EM", "operator:type": "public" }), NICHES)).toBeNull();
    expect(toCandidate(node({ shop: "car_repair" }), NICHES)).toBeNull();
  });

  it("usa o centro de áreas como coordenada", () => {
    const candidate = toCandidate(
      { type: "way", id: 9, center: { lat: -22.1, lon: -43.1 }, tags: { shop: "tyres", name: "B" } },
      NICHES,
    )!;
    expect(candidate).toMatchObject({ lat: -22.1, lon: -43.1, externalId: "way/9" });
  });
});

describe("redes e franquias", () => {
  const detect = createChainDetector({
    brands: [...brands.brands, ...publicBrands.brands],
    ignore: brands.ignore,
  });

  it("usa a marca do OSM", () => {
    expect(detect({ name: "Qualquer", brand: "Q123" }, "saude")).toContain("OpenStreetMap");
  });

  it("acha marcas conhecidas dentro da categoria", () => {
    expect(detect({ name: "Drogarias Pacheco Méier", brand: null }, "saude")).toContain("Pacheco");
    expect(detect({ name: "SMART FIT", brand: null }, "educacao-esporte")).toContain("Smart Fit");
    expect(detect({ name: "Mc Donald's", brand: null }, "automotivo")).toBeNull();
  });

  it.each([
    "Oficina Manuelzinho", "Mecânico Bruno Garagem 39", "Auto Mecânica Cicleyton", "MFGARAGE",
    "JRA Rio Mecânica", "FARO Complexo Automotivo", "Xodó Auto Center", "Auto Center Stop Car",
  ])("não marca como rede: %s", (name) => {
    expect(detect({ name, brand: null }, "automotivo")).toBeNull();
  });
});
