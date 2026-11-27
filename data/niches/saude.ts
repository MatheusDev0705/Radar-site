import { cnae, niche, tag } from "./helpers";
import type { Category } from "./types";

export const saude: Category = {
  slug: "saude",
  name: "Saúde",
  niches: [
    niche({
      slug: "dentista", name: "Dentista", icon: "Smile", template: "saude",
      osm: [tag("amenity=dentist"), tag("healthcare=dentist")],
      cnae: cnae("8630504"),
      offer: "os tratamentos, o endereço com mapa e um botão para agendar consulta pelo WhatsApp",
      services: ["Avaliação", "Limpeza", "Restauração", "Tratamento de canal", "Ortodontia", "Clareamento"],
    }),
    niche({
      slug: "clinica-medica", name: "Clínica médica", icon: "Stethoscope", template: "saude",
      osm: [tag("amenity=clinic"), tag("amenity=doctors")],
      keepKeywords: ["clinica medica", "policlinica"],
      cnae: cnae("8630503 8630502 8630501"),
      offer: "as especialidades, o endereço com mapa e um botão para agendar pelo WhatsApp",
      services: ["Consultas", "Exames", "Retorno", "Check-up"],
    }),
    niche({
      slug: "fisioterapia", name: "Fisioterapia", icon: "Activity", template: "saude",
      osm: [tag("healthcare=physiotherapist")],
      cnae: cnae("8650004"),
      offer: "as áreas de atendimento, o endereço e um botão para agendar avaliação pelo WhatsApp",
      services: ["Avaliação", "Fisioterapia ortopédica", "Reabilitação", "Pilates clínico", "Atendimento domiciliar"],
    }),
    niche({
      slug: "psicologia", name: "Psicologia", icon: "Brain", template: "saude",
      osm: [
        tag("healthcare=psychotherapist"),
        tag("healthcare=*", ["psicolog"]),
        tag("amenity=clinic", ["psicolog"]),
        tag("amenity=doctors", ["psicolog"]),
        tag("office=*", ["psicolog"]),
      ],
      cnae: cnae("8650003"),
      offer: "as formas de atendimento e um botão discreto para o primeiro contato pelo WhatsApp",
      services: ["Terapia individual", "Terapia de casal", "Atendimento infantil", "Atendimento on-line"],
    }),
    niche({
      slug: "nutricao", name: "Nutrição", icon: "Apple", template: "saude",
      osm: [
        tag("healthcare=nutrition_counselling"),
        tag("healthcare=*", ["nutri"]),
        tag("amenity=clinic", ["nutri"]),
      ],
      cnae: cnae("8650002"),
      offer: "as áreas de acompanhamento e um botão para agendar consulta pelo WhatsApp",
      services: ["Consulta nutricional", "Reeducação alimentar", "Nutrição esportiva", "Acompanhamento on-line"],
    }),
    niche({
      slug: "otica", name: "Ótica", icon: "Glasses", template: "loja",
      osm: [tag("shop=optician")],
      cnae: cnae("4774100"),
      offer: "as linhas de armações e lentes, o endereço e um botão para mandar a receita pelo WhatsApp",
      services: ["Óculos de grau", "Óculos de sol", "Lentes de contato", "Ajuste e conserto"],
    }),
    niche({
      slug: "fonoaudiologia", name: "Fonoaudiologia", icon: "MessageCircle", template: "saude",
      osm: [tag("healthcare=speech_therapist")],
      cnae: cnae("8650006"),
      offer: "as áreas de atendimento e um botão para agendar avaliação pelo WhatsApp",
      services: ["Avaliação", "Linguagem infantil", "Voz", "Audiologia", "Motricidade orofacial"],
    }),
    niche({
      slug: "farmacia", name: "Farmácia independente", icon: "Pill", template: "loja",
      osm: [tag("amenity=pharmacy")],
      cnae: cnae("4771701 4771702 4771703"),
      cnaeNote: "Redes são separadas pelo filtro de redes na fase 2.",
      offer: "o endereço, o horário e um botão para consultar e pedir pelo WhatsApp",
      services: ["Medicamentos", "Perfumaria e higiene", "Entrega no bairro", "Aferição de pressão"],
    }),
  ],
};
