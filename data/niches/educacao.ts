import { cnae, niche, tag } from "./helpers";
import type { Category } from "./types";

const TUTOR = ["reforco", "explicadora", "aulas particulares"];
const FIGHT = ["luta", "jiu", "judo", "karate", "capoeira", "muay", "boxe", "taekwondo", "kung fu", "artes marciais"];

export const educacao: Category = {
  slug: "educacao-esporte",
  name: "Educação e esporte",
  niches: [
    niche({
      slug: "academia", name: "Academia", icon: "Dumbbell", template: "educacao-academia",
      osm: [tag("leisure=fitness_centre")],
      cnae: cnae("9313100"),
      offer: "as modalidades, os horários e um botão para marcar uma visita pelo WhatsApp",
      services: ["Musculação", "Treino funcional", "Aulas coletivas", "Avaliação física", "Personal"],
    }),
    niche({
      slug: "escola-de-idiomas", name: "Escola de idiomas", icon: "Languages", template: "educacao-academia",
      osm: [tag("amenity=language_school")],
      cnae: cnae("8593700"),
      offer: "os cursos, o endereço e um botão para pedir informações pelo WhatsApp",
      services: ["Inglês", "Espanhol", "Turmas para crianças", "Turmas para adultos", "Aulas on-line"],
    }),
    niche({
      slug: "reforco-escolar", name: "Reforço escolar", icon: "BookOpen", template: "educacao-academia",
      osm: [
        tag("amenity=prep_school"),
        tag("office=tutoring"),
        tag("amenity=*", TUTOR),
        tag("office=*", TUTOR),
      ],
      cnae: cnae("8599699", TUTOR),
      cnaeNote: "8599-6/99 é genérico: só vale com palavras de reforço no nome.",
      offer: "as séries atendidas, os horários e um botão para os pais tirarem dúvidas pelo WhatsApp",
      services: ["Reforço do ensino fundamental", "Reforço do ensino médio", "Alfabetização", "Ajuda com o dever de casa"],
    }),
    niche({
      slug: "danca-e-lutas", name: "Dança e lutas", icon: "Music", template: "educacao-academia",
      osm: [tag("amenity=dancing_school"), tag("amenity=dojo"), tag("sport=martial_arts")],
      cnae: [...cnae("8592901"), ...cnae("8591100", FIGHT)],
      cnaeNote: "8591-1/00 inclui qualquer ensino de esporte: só vale com nome de luta.",
      offer: "as modalidades, os horários e um botão para marcar uma aula pelo WhatsApp",
      services: ["Aulas para iniciantes", "Turmas infantis", "Turmas para adultos", "Aula experimental"],
    }),
    niche({
      slug: "creche-educacao-infantil", name: "Creche e educação infantil", icon: "Baby", template: "educacao-academia",
      osm: [tag("amenity=kindergarten"), tag("amenity=childcare")],
      cnae: cnae("8511200 8512100"),
      offer: "o espaço, as turmas e um botão para os pais agendarem uma visita pelo WhatsApp",
      services: ["Berçário", "Maternal", "Pré-escola", "Período integral", "Meio período"],
    }),
  ],
};
