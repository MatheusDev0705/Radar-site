@AGENTS.md

# Radar

A fonte da verdade dos requisitos é `ESPECIFICACAO.md`.

## Regras do dono do projeto

- Uma fase por vez; ao fim de cada uma: `npm run check`, `npm run test:e2e`, `npm run build`,
  commit, README e CLAUDE.md atualizados e relatório do que ficou pronto e pendente.
  Em 27/11/2026 o dono pediu para executar o plano inteiro sem esperar entre as fases.
- Detalhe externo (endpoint, layout, limite, termos): conferir na fonte oficial antes de codar.
- Perguntar antes de instalar dependência pesada, criar conta ou recurso pago ou mudar a stack.
- Interface em português do Brasil, datas dd/mm/aaaa, valores em R$. Telas pensadas para 390 px.
- Segredos só em `.env.local`. Nunca expor `SUPABASE_SECRET_KEY` no navegador.
- Nunca guardar CPF, sócios ou IP. Nunca automatizar envio de mensagem. Sem scraping.

## Estrutura

- `data/` catálogo de nichos (editável) e arquivos de referência.
- `src/lib/` regras puras, com testes em `tests/unit/`.
- `src/server/` acesso ao banco e à sessão (`server-only`).
- `src/app/(app)/` telas logadas. Toda página e ação chama `requireUser()`.
- `supabase/migrations/` esquema. Toda tabela: revogar e conceder permissões
  explicitamente, ligar RLS e testar em `tests/unit/` com `tests/support/db.ts`.
- `tests/e2e/fake-supabase.ts` simula o Supabase sobre PGlite. Ao usar um recurso novo
  da API (operador, upload etc.), estender o simulador.

## Fluxo da busca

`create_search` (RPC) cria itens por nicho e reaproveita o cache de 7 dias. O navegador
(`SearchRunner` + `lib/run-search.ts`) consulta a Overpass e envia lotes para
`/api/searches/[id]/ingest`; `lib/ingest.ts` (puro) unifica e classifica; `save_businesses`
grava. Listas vêm de `search_businesses`, que já tira as bloqueadas.

Toda empresa passa por `business_to_json`: ao criar coluna nova, ela aparece no tipo
`Business` e precisa entrar em `save_businesses` e `lib/ingest.ts`.

## Mapa

Leaflet só no navegador (`next/dynamic` com `ssr: false`). Nos testes, tiles e contorno
são simulados (`tests/e2e/map-fixture.ts`).

## CRM

Mudança de etapa só pela RPC `set_lead_status` (regras de venda, mensalidade, lembrete e
bloqueio). O lembrete único é criado por gatilho no primeiro `message_sent`. `blocklist`
não pode ser apagada pelo usuário, e `save_businesses` ignora empresas bloqueadas.

## Sites

`lib/site/render.ts` é puro e roda no navegador (editor, download) e no servidor.
Cada modelo é uma função em `lib/site/templates/`. Os scripts da página são constantes
(dados vão em JSON à parte) para a prévia liberar só eles por hash na CSP. Todo texto
passa por `esc`. Nunca preencher dados desconhecidos com invenções.
Novos modelos: só depois de o dono aprovar o de oficina.

## Prévia pública

`/p/[code]` e `/api/p/[code]` ficam fora do proxy e usam `server/supabase/admin.ts`,
só pelas funções `public_preview`, `today_salt` e `record_preview_event` (permitidas
apenas a `service_role`). A CSP libera os dois scripts por hash: ao mudar um script,
o hash é recalculado sozinho, mas scripts com dados interpolados não funcionam.

## Painel

`dashboard_data()` traz leads, eventos e visitas; as contas ficam em `lib/dashboard.ts`
(puro, no fuso de Brasília). Gráficos: um por medida, uma cor (`--color-chart`).

## CNPJ

ETL em `scripts/cnpj/` (3 passadas; `pipeline.ts` é testado com zips fictícios). Pasta
pública e layout conferidos em 11/2026. CNPJ é texto (pode ter letras). No app, o
navegador chama `/api/searches/[id]/cnpj` em lotes de 300, até 3.000 empresas.
Geocodificação: `/api/geocode`, uma por chamada, com fila no banco. Não aumentar
os limites sem rever a política do Nominatim.

## Visual

O Radar é um instrumento de bordo: petróleo para ações, âmbar só para o que pede atenção.
O destaque é o radar (`components/radar`); o resto se move em resposta a um toque. Classes
prontas em `globals.css` (`.card`, `.check`, `.choice`, `.segmented`, `.chart-panel`,
`.above-dock`). Sem biblioteca de animação: só CSS. O tempo da varredura é `--sweep`.
Cuidado com pseudo-elementos que crescem por `scale`: criam rolagem lateral em 390 px.

## Segurança

- Toda ação e página usa `requireUser()` e toda rota `withUser()`: ambas aceitam só o
  `OWNER_EMAIL` (fora do modo de desenvolvimento, sem ele ninguém entra). Corpo de pedido
  sempre por `readBody` ou `readLimited` (tem teto).
- A CSP das telas é montada no `proxy.ts` (`lib/security.ts`). Script novo escrito direto
  na página precisa do hash lá; domínio externo novo precisa entrar na política.
- No navegador, importar o `z` de `lib/zod.ts` (o Zod padrão testa `eval` e viola a CSP).
- `zz-seguranca.spec.ts` confere cabeçalhos e violações; rodar também com `E2E_PROD=1`.

## Publicação

Preparada para a Vercel (passos no README), ainda não publicada. Corpo de pedido acima
de 4,5 MB é recusado lá: envios grandes do navegador vão por `lib/batch.ts`. A região em
`vercel.json` acompanha a do Supabase.

## Decisões

- Sem `cacheComponents`: o app é todo autenticado e dinâmico.
- Sem shadcn: componentes próprios pequenos em `src/components/ui` e classes em `globals.css`.
- Sem Docker: migrações testadas em PGlite e aplicadas no Supabase com `npm run db:push`.
- O projeto fica no OneDrive; se o build travar arquivos, pausar a sincronização.
