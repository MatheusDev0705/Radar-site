/**
 * Formulário que monta a mensagem de WhatsApp no site gerado, por nicho.
 * São sugestões de perguntas; revise no editor conforme o que o cliente faz.
 */
export interface SiteForm {
  title: string;
  help: string;
  options: string[];
  /** Como as opções marcadas entram na mensagem. */
  listLabel: string;
  fieldLabel: string;
  fieldPlaceholder: string;
  button: string;
}

const car = { fieldLabel: "Modelo e ano do carro", fieldPlaceholder: "Ex.: Onix 2019" };
const help = "Marque o que você percebeu. A mensagem já vai pronta para o WhatsApp.";
const button = "Pedir orçamento no WhatsApp";
const symptoms = "O que está acontecendo";

export const SITE_FORMS: Record<string, SiteForm> = {
  "oficina-mecanica": {
    title: "O que seu carro está fazendo?", help, button, ...car, listLabel: symptoms,
    options: ["Barulho no freio", "Luz da injeção acesa", "Barulho na suspensão", "Ar não gela", "Vazando óleo", "Esquentando", "Quero fazer revisão"],
  },
  "auto-eletrica": {
    title: "O que está falhando?", help, button, ...car, listLabel: symptoms,
    options: ["Não dá partida", "Bateria descarregando", "Farol ou lanterna", "Vidro ou trava elétrica", "Luz no painel", "Cheiro de queimado"],
  },
  "funilaria-pintura": {
    title: "O que precisa reparar?", help: "Marque as peças. Depois mande as fotos pela conversa.", button, ...car, listLabel: "Reparar",
    options: ["Para-choque", "Porta", "Para-lama", "Capô ou teto", "Arranhão", "Amassado pequeno", "Pintura completa"],
  },
  borracharia: {
    title: "Qual é o problema no pneu?", help, button: "Chamar no WhatsApp", ...car, listLabel: "Preciso de ajuda com",
    options: ["Pneu furado", "Pneu murchando", "Trocar pneu", "Calibragem", "Válvula", "Rodízio"],
  },
  "alinhamento-balanceamento": {
    title: "O que o carro está fazendo?", help, button, ...car, listLabel: symptoms,
    options: ["Puxando para um lado", "Volante tremendo", "Volante torto", "Pneu gastando de um lado", "Barulho na suspensão"],
  },
  "lava-jato": {
    title: "Qual serviço você quer?", help: "Escolha o serviço e o melhor horário.", button: "Agendar no WhatsApp", listLabel: "Serviço",
    fieldLabel: "Carro e melhor horário", fieldPlaceholder: "Ex.: HB20, sábado de manhã",
    options: ["Lavagem simples", "Lavagem completa", "Higienização interna", "Polimento", "Lavagem de motor"],
  },
};

export const GENERIC_FORM: SiteForm = {
  title: "Do que você precisa?",
  help: "Escolha o serviço. A mensagem já vai pronta para o WhatsApp.",
  options: [],
  listLabel: "Preciso de",
  fieldLabel: "Melhor horário",
  fieldPlaceholder: "Ex.: sábado de manhã",
  button: "Chamar no WhatsApp",
};
