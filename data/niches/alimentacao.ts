import { cnae, niche, tag } from "./helpers";
import type { Category } from "./types";

const PIZZA = ["pizza"];
const BURGER = ["hamburg", "burger"];
const ACAI = ["acai", "sorvet", "gelato"];
const MARMITA = ["marmit", "quentinha"];
const FOOD_CNAES = "5611201 5611203 5620104";

export const alimentacao: Category = {
  slug: "alimentacao",
  name: "Alimentação",
  niches: [
    niche({
      slug: "restaurante", name: "Restaurante", icon: "UtensilsCrossed", template: "restaurante",
      osm: [tag("amenity=restaurant")],
      keepKeywords: ["restaurante"],
      cnae: cnae("5611201"),
      offer: "o cardápio, o endereço com mapa e um botão para pedir ou reservar pelo WhatsApp",
      services: ["Almoço", "Jantar", "Pratos para viagem", "Entrega", "Reservas"],
    }),
    niche({
      slug: "lanchonete", name: "Lanchonete", icon: "Sandwich", template: "restaurante",
      osm: [tag("amenity=fast_food")],
      keepKeywords: ["lanchonete"],
      cnae: cnae("5611203"),
      offer: "o cardápio e um botão para o cliente montar o pedido pelo WhatsApp",
      services: ["Lanches", "Salgados", "Sucos", "Retirada no balcão", "Entrega"],
    }),
    niche({
      slug: "pizzaria", name: "Pizzaria", icon: "Pizza", template: "restaurante",
      osm: [
        tag("amenity=restaurant cuisine=pizza"),
        tag("amenity=fast_food cuisine=pizza"),
        tag("amenity=restaurant", PIZZA),
        tag("amenity=fast_food", PIZZA),
      ],
      cnae: cnae(FOOD_CNAES, PIZZA),
      offer: "os sabores, e um botão para o cliente mandar o pedido pronto no WhatsApp",
      services: ["Pizzas salgadas", "Pizzas doces", "Bebidas", "Retirada no balcão", "Entrega"],
    }),
    niche({
      slug: "hamburgueria", name: "Hamburgueria", icon: "Beef", template: "restaurante",
      osm: [
        tag("amenity=restaurant cuisine=burger"),
        tag("amenity=fast_food cuisine=burger"),
        tag("amenity=restaurant", BURGER),
        tag("amenity=fast_food", BURGER),
      ],
      cnae: cnae(FOOD_CNAES, BURGER),
      offer: "o cardápio com fotos e um botão para o cliente mandar o pedido pronto no WhatsApp",
      services: ["Hambúrgueres", "Porções", "Bebidas", "Retirada no balcão", "Entrega"],
    }),
    niche({
      slug: "padaria-confeitaria", name: "Padaria e confeitaria", icon: "Croissant", template: "restaurante",
      osm: [tag("shop=bakery"), tag("shop=pastry")],
      cnae: cnae("4721102 1091102"),
      offer: "os produtos, o horário e um botão para encomendar bolos e salgados pelo WhatsApp",
      services: ["Pães", "Bolos", "Doces", "Salgados", "Encomendas"],
    }),
    niche({
      slug: "acai-sorveteria", name: "Açaí e sorveteria", icon: "IceCreamCone", template: "restaurante",
      osm: [tag("amenity=ice_cream"), tag("amenity=*", ["acai"]), tag("shop=*", ["acai"])],
      cnae: [...cnae("5611203", ACAI), ...cnae("4729699", ["acai"])],
      cnaeNote: "A fabricação de sorvetes (1053-8/00) ficou de fora por ser indústria.",
      offer: "os tamanhos e acompanhamentos, e um botão para montar o pedido pelo WhatsApp",
      services: ["Açaí", "Sorvetes", "Milk-shakes", "Acompanhamentos", "Entrega"],
    }),
    niche({
      slug: "marmitaria", name: "Marmitaria", icon: "Soup", template: "restaurante",
      osm: [tag("amenity=restaurant", MARMITA), tag("amenity=fast_food", MARMITA)],
      cnae: [...cnae("5620104"), ...cnae("5611201 5611203", MARMITA)],
      offer: "o cardápio do dia e um botão para pedir a marmita pelo WhatsApp",
      services: ["Marmita do dia", "Tamanhos variados", "Planos semanais", "Retirada no balcão", "Entrega"],
    }),
    niche({
      slug: "bar", name: "Bar", icon: "Beer", template: "restaurante",
      osm: [tag("amenity=bar"), tag("amenity=pub")],
      cnae: cnae("5611204 5611205"),
      offer: "o cardápio, a programação, o mapa e um botão para reservar pelo WhatsApp",
      services: ["Bebidas", "Petiscos", "Reservas", "Eventos"],
    }),
  ],
};
