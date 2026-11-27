# Radar

Ferramenta para achar comércios locais sem site e acompanhar as vendas.
A descrição completa está em [ESPECIFICACAO.md](ESPECIFICACAO.md).

## O que já funciona

| Fase | Estado |
|---|---|
| 1. Base: login, layout, configurações, municípios e 59 nichos | Pronta no código; falta ligar ao Supabase |
| 2. Busca no OpenStreetMap, lista, filtros, pontuação, WhatsApp e CSV | Pronta no código; falta o primeiro deploy |
| 3. Mapa com contornos, agrupamento e cores | Pronta |
| 4. CRM: lista, colunas, notas, histórico, follow-up e bloqueio | Pronta |
| 5. Gerador de site | **Só o modelo de oficina**; os outros 9 esperam sua aprovação |
| 6. Link de prévia com contador | Pronta |
| 7. Painel de vendas | Pronta |
| 8. Fonte CNPJ: carga, unificação, contador e localização sob demanda | Código pronto; **a carga ainda não foi rodada** |
| 9. Google Places | Ainda não feita |

No teste real da fase 2, o OpenStreetMap tinha só 1 das 8 oficinas da lista de
referência. Veja [o relatório](docs/teste-zona-norte.md).

## Primeira instalação

Precisa do Node 24 ou mais novo.

```
npm install
```

### 1. Criar o projeto no Supabase

1. Crie uma conta e um projeto em <https://supabase.com> (o plano grátis serve).
   Guarde a senha do banco.
2. Copie `.env.example` para `.env.local` e preencha com os valores de
   **Project Settings > API Keys** (URL, chave *publishable* e chave *secret*).
   Preencha também `BLOCKLIST_HASH_SECRET` com o comando que está no arquivo.
3. Em **Authentication > Sign In / Providers**, desligue "Allow new users to sign up".
4. Em **Authentication > Users > Add user**, crie o seu usuário com e-mail e senha,
   marcando a confirmação automática.

### 2. Criar as tabelas

Troque `SEU_REF` pelo código do projeto (aparece no endereço do painel):

```
npx supabase login
npx supabase link --project-ref SEU_REF
npm run db:push
```

### 3. Carregar os dados

```
npm run carga:ibge      # 5.571 municípios
npm run carga:nichos    # 59 nichos
```

Os dois aceitam `-- --dry-run` para conferir sem gravar.

### 4. Rodar

```
npm run dev
```

Abra <http://localhost:3000>.

## Comandos

| Comando | Para que serve |
|---|---|
| `npm run check` | lint, tipos e testes de unidade |
| `npm run test:e2e` | testes de tela em 390 px (usa o Edge instalado e um banco simulado) |
| `npm run build` | compilação de produção |
| `npm run relatorio:cnae` | confere os códigos CNAE e atualiza [o relatório](docs/mapeamento-cnae.md) |

## Como a busca funciona

O seu navegador consulta a Overpass direto, então a espera não depende do limite
de tempo da hospedagem. Os resultados vão em lotes para o servidor, que classifica,
unifica e grava. Deixe a tela aberta até terminar; se fechar, a busca recomeça ao
reabrir. Cada resultado vale por 7 dias.

Pesos da pontuação: `data/pontuacao.ts`. Redes conhecidas: `data/redes.json`
(editável) e `data/redes-nsi.json` (gerado por `npm run gerar:redes` a partir do
name-suggestion-index, licença BSD-3-Clause).

## Mapa

As imagens vêm do OpenStreetMap, que pede uso moderado
(<https://operations.osmfoundation.org/policies/tiles/>). Para trocar de provedor,
edite `src/components/map/tiles.ts`.

## Gerador de site

No lead, toque em **Criar site**. O gerador usa só os dados da empresa; o que não é
conhecido aparece em amarelo como "Preencher". Para ver o modelo antes de aprovar:
crie o site de um lead de oficina e abra **Ver site**.

## Prévia e contador

No editor do site, **Publicar prévia** cria o link `/p/<código>` (validade padrão de
30 dias). O contador roda no navegador, ignora robôs (inclusive o do WhatsApp) e as
suas visitas quando você está logado. Não guarda IP: só um hash que muda todo dia.
Em produção, o servidor precisa da variável `SUPABASE_SECRET_KEY`.

## Fonte CNPJ (Receita Federal)

Os arquivos vêm da pasta pública da Receita, atualizada todo mês, e a carga roda na
sua máquina. Layout oficial: <https://www.gov.br/receitafederal/dados/cnpj-metadados.pdf>.

```
npm run cnpj:estimar -- --uf RJ --anos 5     # só lê e estima; não grava nada
npm run cnpj:carga   -- --uf RJ --anos 5     # baixa e processa; não grava no banco
npm run cnpj:carga   -- --uf RJ --anos 5 --confirmar
```

Depois, ligue **CNPJ da Receita Federal** em Ajustes.

**Tamanho** (estimado em 27/11/2026, com o arquivo de 11/2026, RJ e 5 anos):

| Item | Estimativa |
|---|---|
| Empresas no filtro | cerca de 200 mil (97% com telefone) |
| Download e disco | 6,86 GB na pasta `dados-cnpj/` (pode apagar depois) |
| Banco | cerca de 100 MB (plano grátis: 500 MB no total) |

A estimativa do banco usa 500 bytes por linha (415 medidos com dados fictícios).
Cada recarga mensal ocupa espaço extra por algum tempo.

Opções: `--uf RJ,SP`, `--anos 0` (qualquer data), `--secundarios`, `--mes aaaa-mm`.

O que a carga faz:

- só estabelecimentos ativos, com CNAE de algum nicho;
- tira CPF dos nomes e descarta e-mail com CPF; **não baixa o arquivo de sócios**;
- telefone ou e-mail em 5 ou mais empresas: "provável contador";
- mesma raiz com 3 ou mais estabelecimentos ativos, ou mesmo nome fantasia em 3 ou
  mais empresas no estado: rede;
- converte o código de município da Receita para o do IBGE e lista os que sobrarem.

A base não tem coordenadas. Uma empresa do CNPJ só é unida a uma do OpenStreetMap
pelo telefone ou CNPJ, porque a união por nome exige a distância.

### Localização no mapa (Nominatim)

O Radar usa o serviço público do OpenStreetMap, que tem uma
[política de uso](https://operations.osmfoundation.org/policies/nominatim/) rígida:

- no máximo **1 consulta por segundo** para o aplicativo inteiro;
- identificação obrigatória do aplicativo (`NOMINATIM_USER_AGENT`);
- resultados guardados em cache;
- **proibido** consultar em massa, fazer consultas sistemáticas, autocompletar ou revender
  resultados.

Por isso o Radar localiza só ao abrir a empresa e, no mapa, 10 por vez (limite de 300
por dia). Se precisar de volume, troque o serviço (`NOMINATIM_URL`) por uma instância
própria ou um provedor contratado.

## Editar os nichos

Os arquivos ficam em `data/niches/`. Depois de editar, rode `npm run check`,
`npm run relatorio:cnae` e `npm run carga:nichos`. As mensagens e os serviços
também podem ser ajustados na tela **Nichos**; esses ajustes são só seus.

## Atenção antes de publicar

Os termos da Vercel limitam o plano grátis (Hobby) a uso **pessoal ou não comercial**
(<https://vercel.com/legal/terms>, seção "Hobby Plan"). Como o Radar serve para vender,
decida entre o plano pago ou outra hospedagem antes de publicar.

O plano grátis do Supabase tem 500 MB de banco, 1 GB de arquivos, 2 projetos ativos e
pausa o projeto depois de 1 semana sem uso (<https://supabase.com/pricing>, conferido
em 27/11/2026).
