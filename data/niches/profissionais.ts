import { cnae, niche, tag } from "./helpers";
import type { Category } from "./types";

const DESP = ["despachante"];

export const profissionais: Category = {
  slug: "servicos-profissionais",
  name: "Serviços profissionais",
  niches: [
    niche({
      slug: "advocacia", name: "Advocacia", icon: "Scale", template: "profissional-liberal",
      osm: [tag("office=lawyer")],
      cnae: cnae("6911701"),
      offer: "as áreas de atuação, o endereço e um botão para o primeiro contato pelo WhatsApp",
      services: ["Direito civil", "Direito trabalhista", "Direito de família", "Direito previdenciário", "Consultoria"],
    }),
    niche({
      slug: "contabilidade", name: "Contabilidade", icon: "Calculator", template: "profissional-liberal",
      osm: [tag("office=accountant")],
      cnae: cnae("6920601 6920602"),
      offer: "os serviços e um botão para tirar dúvidas pelo WhatsApp",
      services: ["Abertura de empresa", "Contabilidade mensal", "Folha de pagamento", "Imposto de renda", "MEI"],
    }),
    niche({
      slug: "imobiliaria", name: "Imobiliária", icon: "House", template: "profissional-liberal",
      osm: [tag("office=estate_agent")],
      cnae: cnae("6821801 6821802 6822600"),
      offer: "os serviços, a região atendida e um botão para o cliente dizer o que procura pelo WhatsApp",
      services: ["Venda", "Aluguel", "Avaliação de imóveis", "Administração de imóveis"],
    }),
    niche({
      slug: "despachante", name: "Despachante", icon: "FileText", template: "profissional-liberal",
      osm: [tag("office=*", DESP), tag("shop=*", DESP)],
      cnae: cnae("8299799", DESP),
      cnaeNote: "8299-7/99 é um código muito genérico: só vale com 'despachante' no nome.",
      offer: "os serviços, os documentos necessários e um botão para tirar dúvidas pelo WhatsApp",
      services: ["Transferência de veículo", "Licenciamento", "Emplacamento", "Recursos de multa"],
    }),
    niche({
      slug: "fotografia", name: "Fotografia", icon: "Camera", template: "profissional-liberal",
      osm: [tag("craft=photographer")],
      cnae: cnae("7420001"),
      offer: "o portfólio e um botão para consultar datas pelo WhatsApp",
      services: ["Casamentos", "Aniversários", "Ensaios", "Fotos de produtos", "Eventos"],
    }),
    niche({
      slug: "grafica", name: "Gráfica", icon: "Printer", template: "loja",
      osm: [tag("shop=copyshop"), tag("craft=printer"), tag("shop=printing")],
      cnae: cnae("1813001 1813099 8219901"),
      offer: "os produtos e um botão para mandar o arquivo e pedir orçamento pelo WhatsApp",
      services: ["Cartões de visita", "Panfletos", "Banners", "Adesivos", "Cópias e impressões"],
    }),
  ],
};
