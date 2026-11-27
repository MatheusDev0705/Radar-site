import { cnae, niche, tag } from "./helpers";
import type { Category } from "./types";

export const automotivo: Category = {
  slug: "automotivo",
  name: "Automotivo",
  niches: [
    niche({
      slug: "oficina-mecanica", name: "Oficina mecânica", icon: "Wrench", template: "oficina",
      osm: [tag("shop=car_repair")],
      keepKeywords: ["mecanic"],
      cnae: cnae("4520001"),
      offer: "os serviços da oficina, o endereço e um formulário em que o cliente descreve o problema do carro e a mensagem chega pronta no seu WhatsApp",
      services: ["Revisão geral", "Troca de óleo e filtros", "Freios", "Suspensão", "Motor", "Diagnóstico eletrônico"],
    }),
    niche({
      slug: "auto-eletrica", name: "Auto elétrica", icon: "Zap", template: "oficina",
      osm: [tag("shop=car_repair", ["eletric"])],
      cnae: cnae("4520003"),
      offer: "os serviços elétricos que vocês fazem, o endereço e um botão para o cliente explicar o defeito pelo WhatsApp",
      services: ["Bateria", "Alternador", "Motor de partida", "Faróis e lanternas", "Fiação e fusíveis", "Injeção eletrônica"],
    }),
    niche({
      slug: "funilaria-pintura", name: "Funilaria e pintura", icon: "SprayCan", template: "oficina",
      osm: [tag("shop=car_repair", ["funilaria", "lanternagem", "pintura", "funileiro", "lanterneiro"])],
      cnae: cnae("4520002"),
      offer: "fotos dos trabalhos, os serviços e um botão para o cliente pedir orçamento pelo WhatsApp",
      services: ["Funilaria", "Pintura completa", "Pintura de peças", "Martelinho de ouro", "Polimento", "Reparo de para-choque"],
    }),
    niche({
      slug: "borracharia", name: "Borracharia", icon: "CircleDot", template: "oficina",
      osm: [tag("shop=tyres"), tag("shop=car_repair", ["borrach"])],
      cnae: cnae("4520006"),
      cnaeNote: "A venda de pneus (4530-7/05) ficou de fora por ser comércio.",
      offer: "o endereço com mapa, o horário e um botão para chamar no WhatsApp na hora do pneu furado",
      services: ["Conserto de pneu", "Troca de pneu", "Calibragem", "Troca de válvula", "Rodízio de pneus"],
    }),
    niche({
      slug: "alinhamento-balanceamento", name: "Alinhamento e balanceamento", icon: "Gauge", template: "oficina",
      osm: [
        tag("shop=tyres", ["alinhamento", "balanceamento"]),
        tag("shop=car_repair", ["alinhamento", "balanceamento"]),
      ],
      cnae: cnae("4520004"),
      offer: "os serviços, o endereço com mapa e um botão para agendar pelo WhatsApp",
      services: ["Alinhamento", "Balanceamento", "Cambagem", "Rodízio de pneus", "Suspensão"],
    }),
    niche({
      slug: "lava-jato", name: "Lava-jato e estética automotiva", icon: "Droplets", template: "oficina",
      osm: [tag("amenity=car_wash")],
      cnae: cnae("4520005"),
      offer: "os tipos de lavagem, fotos e um botão para marcar horário pelo WhatsApp",
      services: ["Lavagem simples", "Lavagem completa", "Higienização interna", "Polimento", "Enceramento", "Lavagem de motor"],
    }),
    niche({
      slug: "autopecas", name: "Autopeças", icon: "Cog", template: "loja",
      osm: [tag("shop=car_parts")],
      cnae: cnae("4530703 4530704"),
      offer: "as linhas de peças, o endereço e um botão para o cliente consultar uma peça pelo WhatsApp",
      services: ["Peças de motor", "Freios", "Suspensão", "Parte elétrica", "Óleos e filtros", "Acessórios"],
    }),
    niche({
      slug: "autoescola", name: "Autoescola", icon: "CarFront", template: "educacao-academia",
      osm: [tag("amenity=driving_school")],
      cnae: cnae("8599601"),
      offer: "as categorias de habilitação, o endereço e um botão para tirar dúvidas pelo WhatsApp",
      services: ["Primeira habilitação", "Categoria A (moto)", "Categoria B (carro)", "Adição de categoria", "Aulas para habilitados"],
    }),
  ],
};
