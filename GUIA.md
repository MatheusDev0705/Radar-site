# Guia do Radar

Como o sistema funciona, como ligar o servidor e como mantê-lo seguro.

## Ligar o servidor

Abra o **PowerShell** e rode:

```powershell
cd C:\Users\mtmat\OneDrive\Documentos\Projetos\Radar
npm start
```

Quando aparecer `Ready`, abra <http://localhost:3000> no navegador e entre com o seu
e-mail e senha.

| Para | Faça |
|---|---|
| Manter ligado | deixe a janela do PowerShell aberta |
| Desligar | clique na janela e aperte `Ctrl + C` |
| Ver mudanças feitas no código | desligue, rode `npm run build` e depois `npm start` |

### Os três jeitos de ligar

| Comando | Quando usar | Quem acessa |
|---|---|---|
| `npm start` | no dia a dia (rápido) | só este computador |
| `npm run dev` | ao programar; atualiza sozinho, mas é lento | só este computador |
| `npm run start:rede` | para abrir no celular, no **seu** Wi-Fi | qualquer aparelho da rede |

Com `start:rede`, descubra o endereço do computador com `ipconfig` (linha "Endereço
IPv4") e abra `http://ESSE-ENDERECO:3000` no celular. A conexão é **sem criptografia**:
quem estiver na mesma rede pode interceptar a senha. Nunca use em Wi-Fi público ou
compartilhado e desligue quando terminar.

### Se der problema

| O que aparece | O que fazer |
|---|---|
| `Could not find a production build` | rode `npm run build` e depois `npm start` |
| `EADDRINUSE` (porta 3000 ocupada) | o servidor já está ligado. Para encerrar: `Get-NetTCPConnection -LocalPort 3000 -State Listen \| ForEach-Object { Stop-Process -Id $_.OwningProcess }` |
| `Jest worker encountered 2 child process exceptions` | só acontece no `npm run dev`: desligue e ligue de novo, ou use `npm start` |
| "Muitas tentativas" no login | espere 15 minutos, ou reinicie o servidor |
| "E-mail ou senha incorretos" com a senha certa | confira se `OWNER_EMAIL` no `.env.local` é o seu e-mail de login |
| Nada carrega, erro de banco | o Supabase grátis pausa depois de 1 semana sem uso: reative no painel |
| Build falha com arquivo travado | pause a sincronização do OneDrive e repita |

Primeira instalação (criar o projeto no Supabase, tabelas e dados): veja o
[README](README.md#primeira-instalação).

## Como o Radar funciona

```
Seu navegador ──► Radar (este computador) ──► Supabase (banco, login e imagens, na nuvem)
      │                      │
      │                      ├──► IBGE (contorno das cidades)
      │                      ├──► Nominatim (localizar um endereço no mapa)
      │                      └──► Google Places (opcional, desligado)
      └──► Overpass / OpenStreetMap (busca de empresas e imagens do mapa)
```

O servidor roda no seu computador. Os **dados ficam no Supabase**: desligar o computador
não apaga nada.

### O caminho de uma venda

1. **Buscar:** você escolhe cidade (ou bairros, raio, estado) e nichos. O Radar consulta
   o OpenStreetMap e, se ligada, a base do CNPJ.
2. **Classificar:** cada empresa recebe uma situação (sem site, só redes, verificar, tem
   site) e uma pontuação. Redes e franquias ficam separadas. Resultados valem 7 dias.
3. **Leads:** você adiciona as empresas boas ao CRM. Dá para tirar do CRM depois, no
   cartão da empresa, na lista, nas colunas ou na tela do lead.
4. **Mensagem:** o botão WhatsApp abre a conversa com o texto pronto. **Quem envia é
   você**; depois confirme "Sim, enviei" para o Radar registrar.
5. **Site e prévia:** gere o site da empresa, ajuste e publique um link de prévia. O
   contador mostra visitas e cliques em "Quero esse site". O link só abre para o cliente
   quando o Radar estiver publicado na internet.
6. **Painel:** o Início mostra quem espera resposta, o faturamento, a meta e o funil.

"Não quer contato" é definitivo: a empresa some das buscas e não pode ser reativada.

## Segurança

Nenhum sistema fica imune a ataques. O que está abaixo reduz bastante o risco.

### O que você precisa fazer

- [ ] **Desligar o cadastro de contas** no Supabase: **Authentication > Sign In /
      Providers >** desligue **"Allow new users to sign up"**. Com ele ligado, um
      estranho pode criar uma conta no seu projeto, ocupar o seu banco e guardar
      arquivos nele.
- [ ] Usar uma **senha longa e única** no Radar, no Supabase e na Microsoft (OneDrive).
- [ ] Ligar a **verificação em duas etapas** no Supabase, na Microsoft e no seu e-mail.
- [ ] Lembrar que a pasta está no **OneDrive**, então o `.env.local` (com as chaves) é
      copiado para a nuvem. Nunca compartilhe a pasta; se puder, mova o projeto para
      fora do OneDrive.
- [ ] Rodar a conferência de vez em quando: `npm run seguranca`. Ela só lê e diz o que
      está aberto.

### O que o sistema já faz

| Proteção | Como funciona |
|---|---|
| Só o dono entra | com `OWNER_EMAIL`, outra conta é recusada nas telas e nas rotas do Radar |
| Cada um vê só o seu | o banco aplica a regra por usuário em todas as tabelas (RLS); sem login, nada responde |
| Senha por tentativa | 5 erros do mesmo lugar, ou 30 no mesmo e-mail, bloqueiam por 15 minutos |
| Sessão | cookie invisível para scripts, e só por https quando houver https |
| Código injetado | política de conteúdo (CSP) com marca nova a cada acesso; textos do site gerado são sempre neutralizados |
| Outros sites | não conseguem mostrar o Radar em um quadro nem enviar dados em seu nome |
| Pedidos gigantes | cada rota tem um tamanho máximo |
| Páginas públicas de prévia | limite de acessos por minuto; o contador não guarda IP |
| Acesso a redes internas | a conferência de domínios recusa endereços internos |
| Só neste computador | `npm start` não aceita conexões de outros aparelhos |
| CSV | texto que parece fórmula não é executado pelo Excel |

### Limites

- O cadastro de contas é controlado no Supabase: `OWNER_EMAIL` protege o Radar, mas não
  impede alguém de usar o Supabase diretamente. Por isso o primeiro item da lista.
- Os limites de tentativas ficam na memória do servidor: zeram ao reiniciar e, se um dia
  houver várias instâncias na hospedagem, cada uma conta a sua.
- O endereço de quem acessa é informado pela rede e pode ser falsificado quando não há
  uma hospedagem na frente; por isso as páginas públicas têm também um teto geral.

### Se uma chave vazar

1. No Supabase, em **Project Settings > API Keys**, crie uma nova chave secreta, apague
   a antiga e atualize o `.env.local`.
2. Troque a sua senha e saia das outras sessões em **Authentication > Users**.
3. **Não troque** `BLOCKLIST_HASH_SECRET` sem necessidade: os bloqueios de "Não quer
   contato" deixam de valer.

### Antes de publicar na internet

Siga a seção [Publicar](README.md#publicar) do README: plano permitido pelos termos,
cadastro desligado no Supabase, variáveis na hospedagem (**inclusive `OWNER_EMAIL`**,
sem a qual ninguém entra) e `npm run seguranca`.
