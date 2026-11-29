import type { Metadata } from "next";

export const metadata: Metadata = { title: "Fontes de dados" };

const SOURCES = [
  {
    name: "OpenStreetMap",
    credit: "© colaboradores do OpenStreetMap",
    text: "Empresas, coordenadas e mapas. Dados sob a licença ODbL.",
    url: "https://www.openstreetmap.org/copyright",
  },
  {
    name: "name-suggestion-index",
    credit: "© contribuidores do name-suggestion-index (BSD-3-Clause)",
    text: "Lista de marcas usada para separar redes e franquias.",
    url: "https://github.com/osmlab/name-suggestion-index",
  },
  {
    name: "IBGE",
    credit: "Fonte: IBGE",
    text: "Lista de municípios, limites territoriais e tabela de atividades (CNAE/CONCLA).",
    url: "https://servicodados.ibge.gov.br/api/docs/",
  },
  {
    name: "Google Maps (opcional)",
    credit: "Google Maps",
    text: "Conferência de uma empresa por vez, quando ligada. Só o identificador do lugar é guardado.",
    url: "https://cloud.google.com/maps-platform/terms",
  },
  {
    name: "Receita Federal do Brasil",
    credit: "Fonte: Dados Abertos do CNPJ, Receita Federal",
    text: "Cadastro público de empresas.",
    url: "https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/dados-abertos",
  },
];

export default function DataSourcesPage() {
  return (
    <>
      <h1 className="text-3xl font-bold sm:text-5xl">Fontes de dados</h1>
      <p>
        O Radar usa só dados públicos de empresas. Não guarda CPF, sócios nem telefone pessoal dos
        donos.
      </p>
      <ul className="space-y-3">
        {SOURCES.map((source) => (
          <li key={source.name} className="card space-y-1">
            <h2 className="text-lg font-bold">{source.name}</h2>
            <p>{source.text}</p>
            <a href={source.url} target="_blank" rel="noreferrer" className="inline-block py-2 font-medium text-brand underline">
              {source.credit}
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}
