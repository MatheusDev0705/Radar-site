import { cnae, niche, tag } from "./helpers";
import type { Category } from "./types";

export const pets: Category = {
  slug: "pets",
  name: "Pets",
  niches: [
    niche({
      slug: "pet-shop", name: "Pet shop", icon: "PawPrint", template: "pet",
      osm: [tag("shop=pet")],
      keepKeywords: ["pet shop", "petshop"],
      cnae: cnae("4789004"),
      offer: "os produtos e serviços, o endereço e um botão para pedir pelo WhatsApp",
      services: ["Rações", "Acessórios", "Higiene", "Banho e tosa", "Entrega no bairro"],
    }),
    niche({
      slug: "banho-e-tosa", name: "Banho e tosa", icon: "Bath", template: "pet",
      osm: [tag("shop=pet_grooming"), tag("shop=pet", ["banho", "tosa"])],
      cnae: cnae("9609208"),
      cnaeNote: "A lista oficial do CNAE coloca alguns pet shops de serviço neste código.",
      offer: "os serviços e um botão para o dono escolher o horário do banho pelo WhatsApp",
      services: ["Banho", "Tosa higiênica", "Tosa completa", "Hidratação", "Corte de unhas", "Leva e traz"],
    }),
    niche({
      slug: "clinica-veterinaria", name: "Clínica veterinária", icon: "Syringe", template: "pet",
      osm: [tag("amenity=veterinary")],
      cnae: cnae("7500100"),
      offer: "os atendimentos, o endereço com mapa e um botão para agendar consulta pelo WhatsApp",
      services: ["Consulta", "Vacinação", "Exames", "Cirurgias", "Internação"],
    }),
    niche({
      slug: "hotel-creche-caes", name: "Hotel e creche para cães", icon: "Dog", template: "pet",
      osm: [tag("amenity=animal_boarding")],
      cnae: cnae("9609207"),
      offer: "fotos do espaço, como funciona a estadia e um botão para consultar datas pelo WhatsApp",
      services: ["Hospedagem", "Creche diária", "Recreação", "Adestramento"],
    }),
  ],
};
