import { cnae, niche, tag } from "./helpers";
import type { Category } from "./types";

const REPAIR = ["assistencia", "conserto", "reparo"];

export const comercio: Category = {
  slug: "comercio-assistencia",
  name: "Comércio e assistência técnica",
  niches: [
    niche({
      slug: "loja-de-roupas", name: "Loja de roupas", icon: "Shirt", template: "loja",
      osm: [tag("shop=clothes")],
      cnae: cnae("4781400"),
      offer: "fotos das peças, o endereço e um botão para consultar tamanhos pelo WhatsApp",
      services: ["Moda feminina", "Moda masculina", "Moda infantil", "Acessórios"],
    }),
    niche({
      slug: "assistencia-celular", name: "Assistência de celular", icon: "Smartphone", template: "loja",
      osm: [tag("shop=mobile_phone")],
      cnae: [...cnae("9512600"), ...cnae("4752100", REPAIR)],
      offer: "os consertos que vocês fazem e um botão para o cliente informar o aparelho e o defeito pelo WhatsApp",
      services: ["Troca de tela", "Troca de bateria", "Conector de carga", "Software", "Películas e capas"],
    }),
    niche({
      slug: "assistencia-informatica", name: "Assistência de informática", icon: "Laptop", template: "loja",
      osm: [tag("shop=computer")],
      cnae: cnae("9511800"),
      offer: "os serviços e um botão para o cliente descrever o defeito pelo WhatsApp",
      services: ["Formatação", "Conserto de notebook", "Montagem de computador", "Troca de peças", "Redes"],
    }),
    niche({
      slug: "floricultura", name: "Floricultura", icon: "Flower", template: "loja",
      osm: [tag("shop=florist")],
      cnae: cnae("4789002"),
      offer: "fotos dos arranjos e um botão para encomendar pelo WhatsApp",
      services: ["Buquês", "Arranjos", "Plantas", "Cestas", "Entrega"],
    }),
    niche({
      slug: "chaveiro", name: "Chaveiro", icon: "KeyRound", template: "servicos-casa",
      osm: [tag("shop=locksmith"), tag("craft=key_cutter"), tag("craft=locksmith")],
      cnae: cnae("9529102"),
      offer: "os serviços, o endereço com mapa e um botão para chamar pelo WhatsApp",
      services: ["Cópia de chaves", "Abertura de portas", "Troca de fechaduras", "Chaves automotivas"],
    }),
  ],
};
