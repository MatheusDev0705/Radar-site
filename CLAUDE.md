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

## Decisões

- Sem `cacheComponents`: o app é todo autenticado e dinâmico.
- Sem shadcn: componentes próprios pequenos em `src/components/ui` e classes em `globals.css`.
- Sem Docker: migrações testadas em PGlite e aplicadas no Supabase com `npm run db:push`.
- O projeto fica no OneDrive; se o build travar arquivos, pausar a sincronização.
