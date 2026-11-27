import { cnae, niche, tag } from "./helpers";
import type { Category } from "./types";

const AC = ["ar condicionado", "refrigeracao", "climatizacao"];

export const casa: Category = {
  slug: "casa-construcao",
  name: "Casa e construção",
  niches: [
    niche({
      slug: "material-de-construcao", name: "Material de construção", icon: "BrickWall", template: "loja",
      osm: [tag("shop=hardware"), tag("shop=doityourself")],
      cnae: cnae("4744001 4744005 4744099"),
      offer: "as linhas de produtos, o endereço e um botão para pedir orçamento pelo WhatsApp",
      services: ["Material básico", "Ferragens", "Ferramentas", "Tintas", "Material elétrico e hidráulico", "Entrega"],
    }),
    niche({
      slug: "eletricista", name: "Eletricista", icon: "Plug", template: "servicos-casa",
      osm: [tag("craft=electrician")],
      cnae: cnae("4321500"),
      offer: "os serviços, os bairros atendidos e um botão para o cliente descrever o problema pelo WhatsApp",
      services: ["Instalações elétricas", "Reparos", "Troca de disjuntores", "Quadro de força", "Iluminação"],
    }),
    niche({
      slug: "encanador", name: "Encanador", icon: "Pipette", template: "servicos-casa",
      osm: [tag("craft=plumber")],
      cnae: cnae("4322301"),
      offer: "os serviços, os bairros atendidos e um botão para o cliente descrever o problema pelo WhatsApp",
      services: ["Vazamentos", "Desentupimento", "Instalação hidráulica", "Caixa d'água", "Aquecedores"],
    }),
    niche({
      slug: "pintor", name: "Pintor", icon: "PaintRoller", template: "servicos-casa",
      osm: [tag("craft=painter")],
      cnae: cnae("4330404"),
      offer: "fotos de trabalhos, os serviços e um botão para pedir orçamento pelo WhatsApp",
      services: ["Pintura residencial", "Pintura comercial", "Textura", "Massa corrida", "Pintura de fachada"],
    }),
    niche({
      slug: "vidracaria", name: "Vidraçaria", icon: "PanelTop", template: "servicos-casa",
      osm: [tag("shop=glaziery"), tag("craft=glaziery")],
      cnae: cnae("4743100"),
      offer: "fotos de trabalhos e um botão para mandar as medidas pelo WhatsApp",
      services: ["Box para banheiro", "Janelas", "Portas de vidro", "Espelhos", "Troca de vidros"],
    }),
    niche({
      slug: "serralheria", name: "Serralheria", icon: "Anvil", template: "servicos-casa",
      osm: [tag("craft=metal_construction")],
      cnae: cnae("2542000 2512800"),
      offer: "fotos de trabalhos e um botão para pedir orçamento pelo WhatsApp",
      services: ["Portões", "Grades", "Corrimãos", "Estruturas metálicas", "Manutenção de portões"],
    }),
    niche({
      slug: "marcenaria", name: "Marcenaria e móveis planejados", icon: "Hammer", template: "servicos-casa",
      osm: [tag("craft=carpenter"), tag("craft=joiner"), tag("shop=furniture", ["planejad"])],
      cnae: cnae("3101200"),
      offer: "fotos dos projetos e um botão para o cliente mandar o ambiente e as medidas pelo WhatsApp",
      services: ["Cozinhas planejadas", "Armários", "Quartos planejados", "Móveis sob medida", "Reparos"],
    }),
    niche({
      slug: "ar-condicionado", name: "Ar-condicionado", icon: "AirVent", template: "servicos-casa",
      osm: [tag("craft=hvac")],
      cnae: [...cnae("4322302"), ...cnae("4321500 9521500", AC)],
      cnaeNote: "Quem instala ar residencial costuma estar em outros códigos; por isso as regras por nome.",
      offer: "os serviços, os bairros atendidos e um botão para agendar visita pelo WhatsApp",
      services: ["Instalação", "Limpeza", "Manutenção", "Carga de gás", "Desinstalação"],
    }),
  ],
};
