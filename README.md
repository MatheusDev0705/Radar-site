# Radar

Ferramenta para achar comércios locais sem site e acompanhar as vendas.
Para ligar o servidor, entender o funcionamento e cuidar da segurança, veja o
[GUIA.md](GUIA.md). A descrição completa está em [ESPECIFICACAO.md](ESPECIFICACAO.md).

## Estado em 27/11/2026

Tudo foi testado no computador, com um **banco simulado** (PGlite) e respostas fixas
no lugar dos serviços externos. **Ainda não rodou num projeto Supabase real nem foi
publicado.**

| Fase | Estado |
|---|---|
| 1. Base: login, configurações, municípios e 59 nichos | Pronta; revise o [mapeamento CNAE](docs/mapeamento-cnae.md) |
| 2. Busca no OpenStreetMap, filtros, pontuação, WhatsApp e CSV | Pronta; falta o primeiro deploy |
| 3. Mapa | Pronta |
| 4. CRM | Pronta |
| 5. Gerador de site | **Só o modelo de oficina**; os outros 9 esperam sua aprovação |
| 6. Link de prévia com contador | Pronta |
| 7. Painel de vendas | Pronta |
| 8. Fonte CNPJ | Código pronto; **a carga completa nunca foi rodada** |
| 9. Google Places | **Versão reduzida**, por causa dos termos do Google |

No teste real da fase 2, o OpenStreetMap tinha só 1 das 8 oficinas da lista de
referência. Veja [o relatório](docs/teste-zona-norte.md). Exemplo do modelo de
oficina: `docs/exemplos/modelo-oficina.html`.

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

No dia a dia, use a versão compilada, bem mais rápida:

```
npm run build   # só na primeira vez e depois de mudar o código
npm start
```

Para programar, com atualização automática (mais lento):

```
npm run dev
```

Abra <http://localhost:3000>. Os dois comandos aceitam conexões só deste computador;
para a rede local, veja `start:rede` no [GUIA.md](GUIA.md).

Preencha `OWNER_EMAIL` no `.env.local` com o seu e-mail de login. No `npm start` e na
hospedagem, sem ele ninguém entra.

A velocidade também depende da região do projeto no Supabase: as telas fazem consultas
ao banco, e um projeto em São Paulo responde bem mais rápido para quem está no Brasil.

## Comandos

| Comando | Para que serve |
|---|---|
| `npm run check` | lint, tipos e testes de unidade |
| `npm run test:e2e` | testes de tela em 390 px (usa o Edge instalado e um banco simulado) |
| `E2E_PROD=1 npx playwright test` | os mesmos testes na versão compilada (no Git Bash; rode `npm run build` depois) |
| `npm run build` | compilação de produção |
| `npm run seguranca` | confere, só lendo, o que está aberto no projeto real |
| `npm run relatorio:cnae` | confere os códigos CNAE e atualiza [o relatório](docs/mapeamento-cnae.md) |

## Como a busca funciona

O seu navegador consulta a Overpass direto, então a espera não depende do limite
de tempo da hospedagem. Os resultados vão em lotes para o servidor, que classifica,
unifica e grava. Deixe a tela aberta até terminar; se fechar, a busca recomeça ao
reabrir. Cada resultado vale por 7 dias.

Pesos da pontuação: `data/pontuacao.ts`. Redes conhecidas: `data/redes.json`
(editável) e `data/redes-nsi.json` (gerado por `npm run gerar:redes` a partir do
name-suggestion-index, licença BSD-3-Clause).

## Adicionar empresa à mão

Em **Meus leads > Adicionar empresa**, digite o que você achou no Maps. Ela entra no
CRM, com WhatsApp, nota e criação do site. Se o telefone já existir, os registros
são unidos.

## Aparência

Modo claro e noturno pelo botão no topo; sem escolha salva, segue o aparelho. As cores
e as animações ficam em `src/app/globals.css` (os pares de texto e fundo têm teste de
contraste). No Início, cada ponto do radar é um lead; os âmbar esperam por você, e todos
acendem quando a varredura passa. A meta do mês aparece num mostrador com ponteiro, e
cada lead tem uma trilha das etapas do funil. As animações param quando o aparelho pede
menos movimento.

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

## Google Places (opcional, desligado)

**Diferença em relação à especificação:** o Google não é uma fonte de busca no Radar.
Os termos proíbem guardar nomes, endereços e telefones, exportar esses dados e, pela
cópia dos termos que achei, mostrá-los em mapa que não seja do Google
(<https://developers.google.com/maps/documentation/places/web-service/policies>).
Isso não combina com uma base de leads com CSV e mapa do OpenStreetMap.

O que existe: o botão **Conferir no Google** na tela da empresa e do lead, que mostra
na hora o que o Google tem (inclusive se há site). Nada é guardado além do
identificador do lugar, quando você confirma.

Para usar: crie uma chave da Places API (New) com faturamento, coloque em
`GOOGLE_PLACES_API_KEY` e ligue em Ajustes. Há limite diário (padrão 30).
Preço conferido em 27/11/2026: 1.000 chamadas grátis por mês, depois US$ 35 por mil.

A página de termos completa (<https://cloud.google.com/maps-platform/terms>, item 3.2.3)
não pôde ser lida automaticamente. **Leia antes de ligar.**

## Editar os nichos

Os arquivos ficam em `data/niches/`. Depois de editar, rode `npm run check`,
`npm run relatorio:cnae` e `npm run carga:nichos`. As mensagens e os serviços
também podem ser ajustados na tela **Nichos**; esses ajustes são só seus.

## Publicar

Ainda não foi feito. O projeto está preparado para a Vercel: `vercel.json` roda o
servidor em Portland (`pdx1`), na mesma região do banco atual (`us-west-2`; se o banco
mudar de região, mude aqui), e `.vercelignore` impede o envio de segredos e arquivos
locais.

### Antes

1. Os termos da Vercel limitam o plano grátis (Hobby) a uso **pessoal ou não comercial**
   (<https://vercel.com/legal/terms>, seção "Hobby Plan"). Como o Radar serve para
   vender, use o plano Pro (US$ 20 por mês em <https://vercel.com/pricing>, conferido em
   28/11/2026) e ajuste o limite de gastos extras. Para outra hospedagem, confira os
   termos dela.
2. No Supabase, desligue **"Allow new users to sign up"** e rode `npm run seguranca`.

### Publicar (PowerShell, na pasta do projeto)

1. `npx vercel@latest login`
2. `npx vercel@latest link` e crie um projeto novo. Se perguntar se quer baixar as
   variáveis do projeto, responda **não**, para não mexer no seu `.env.local`.
3. No painel da Vercel, abra o projeto, **Environment Variables**, e cadastre no
   ambiente **Production** as variáveis abaixo, com os mesmos valores do `.env.local`.
4. `npx vercel@latest --prod`. No fim aparece o endereço publicado.

| Variável | Tipo | Observação |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Config | |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Config | feita para ficar no navegador |
| `OWNER_EMAIL` | Config | sem ela ninguém entra |
| `SUPABASE_SECRET_KEY` | **Secret** | prévia pública e localização no mapa |
| `BLOCKLIST_HASH_SECRET` | **Secret** | a **mesma** do computador, senão os bloqueios deixam de valer |
| `NOMINATIM_USER_AGENT` | Config | opcional |
| `GOOGLE_PLACES_API_KEY` | **Secret** | só se for usar |

Mudou uma variável? Publique de novo: ela não vale para o que já está no ar. Os scripts
de carga rodam só no seu computador.

### Depois

Entre no endereço publicado, faça uma busca, publique uma prévia e abra o link dela no
celular. O limite de requisições usa o endereço de rede informado pela hospedagem
(`x-forwarded-for`) e fica na memória de cada instância.

O plano grátis do Supabase tem 500 MB de banco, 1 GB de arquivos, 2 projetos ativos e
pausa o projeto depois de 1 semana sem uso (<https://supabase.com/pricing>, conferido
em 27/11/2026).
