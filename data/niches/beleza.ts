import { cnae, niche, tag } from "./helpers";
import type { Category } from "./types";

const BARBER = ["barbearia", "barber", "barbeiro"];
const NAILS = ["manicure", "nail", "esmalteria", "unha"];
const BROWS = ["sobrancelha", "cilios"];

export const beleza: Category = {
  slug: "beleza",
  name: "Beleza e estética",
  niches: [
    niche({
      slug: "salao-de-beleza", name: "Salão de beleza", icon: "Scissors", template: "beleza",
      osm: [tag("shop=hairdresser")],
      keepKeywords: ["salao", "cabeleireir"],
      cnae: cnae("9602501"),
      offer: "os serviços do salão, fotos e um botão para o cliente escolher o serviço e o horário pelo WhatsApp",
      services: ["Corte", "Escova", "Coloração", "Hidratação", "Penteado", "Manicure e pedicure"],
    }),
    niche({
      slug: "barbearia", name: "Barbearia", icon: "Scissors", template: "barbearia",
      osm: [tag("shop=hairdresser hairdresser=barber"), tag("shop=hairdresser", BARBER)],
      cnae: cnae("9602501", BARBER),
      offer: "os cortes e serviços, fotos e um botão para marcar horário pelo WhatsApp",
      services: ["Corte masculino", "Barba", "Corte e barba", "Sobrancelha", "Corte infantil", "Pigmentação"],
    }),
    niche({
      slug: "manicure-nail-design", name: "Manicure e nail design", icon: "Hand", template: "beleza",
      osm: [tag("shop=beauty beauty=nails"), tag("shop=beauty", NAILS)],
      cnae: cnae("9602501", NAILS),
      offer: "fotos das unhas, os serviços e um botão para marcar horário pelo WhatsApp",
      services: ["Manicure", "Pedicure", "Alongamento em gel", "Alongamento em fibra", "Esmaltação em gel", "Nail art"],
    }),
    niche({
      slug: "clinica-de-estetica", name: "Clínica de estética", icon: "Sparkles", template: "beleza",
      osm: [tag("shop=beauty")],
      keepKeywords: ["estetica"],
      cnae: cnae("9602502"),
      offer: "os procedimentos, o endereço e um botão para agendar uma avaliação pelo WhatsApp",
      services: ["Limpeza de pele", "Massagem modeladora", "Drenagem linfática", "Depilação", "Tratamentos faciais", "Tratamentos corporais"],
    }),
    niche({
      slug: "sobrancelha-cilios", name: "Sobrancelha e cílios", icon: "Eye", template: "beleza",
      osm: [tag("shop=beauty", BROWS)],
      cnae: cnae("9602502", BROWS),
      offer: "fotos dos resultados, os serviços e um botão para marcar horário pelo WhatsApp",
      services: ["Design de sobrancelha", "Henna", "Micropigmentação", "Extensão de cílios", "Lash lifting"],
    }),
    niche({
      slug: "estudio-de-tatuagem", name: "Estúdio de tatuagem", icon: "PenTool", template: "barbearia",
      osm: [tag("shop=tattoo")],
      cnae: cnae("9609206"),
      offer: "o portfólio de trabalhos e um botão para o cliente mandar a ideia da tatuagem pelo WhatsApp",
      services: ["Tatuagem autoral", "Fine line", "Cobertura", "Retoque", "Piercing"],
    }),
    niche({
      slug: "cosmeticos-perfumaria", name: "Cosméticos e perfumaria", icon: "Flower2", template: "loja",
      osm: [tag("shop=cosmetics"), tag("shop=perfumery")],
      cnae: cnae("4772500"),
      offer: "as linhas de produtos, o endereço e um botão para consultar pelo WhatsApp",
      services: ["Perfumes", "Maquiagem", "Cuidados com o cabelo", "Cuidados com a pele", "Kits para presente"],
    }),
  ],
};
