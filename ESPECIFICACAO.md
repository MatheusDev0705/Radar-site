# Radar: sistema para achar comércios sem site

Nome provisório; dá para trocar depois.

## Antes de começar: como quero que você trabalhe

1. Leia este arquivo inteiro antes de escrever código.
2. Primeiro me mostre o plano: estrutura de pastas, esquema do banco, ordem das fases e os detalhes das APIs externas que você vai conferir. Espere eu aprovar.
3. Trabalhe uma fase por vez. Ao fim de cada fase:
   - rode lint, typecheck e testes;
   - suba o app e confira o fluxo;
   - faça um commit e atualize o README e o CLAUDE.md;
   - me diga o que ficou pronto e o que ficou pendente.
   Só passe para a próxima fase quando eu mandar.
4. Se não tiver certeza de um detalhe externo (endpoint, layout de arquivo, limite de uso, termos), confira na documentação oficial antes de codar e me diga o que conferiu. Não invente endpoints.
5. Me pergunte antes de instalar dependência pesada, criar conta ou recurso pago, ou mudar a stack.
6. Segredos ficam só no `.env.local`. Mantenha um `.env.example` sem valores. Nunca exponha chave de serviço no navegador.
7. Textos da interface em português do Brasil, simples e diretos. Datas no formato dd/mm/aaaa e valores em R$.
8. Não copie textos, marca nem layout de outros produtos parecidos. Crie uma identidade visual própria.

## O que é

Uma ferramenta para quem vende sites a comércios locais. Eu escolho cidade, região e nicho, e o sistema lista as empresas que parecem não ter site, com contato, mapa e mensagem de WhatsApp pronta. Depois acompanho cada empresa num CRM, gero uma prévia do site dela e vejo se ela abriu.

- Quem usa sou eu, sozinho, muitas vezes pelo celular enquanto mando as mensagens. A tela de resultados e a tela do lead precisam funcionar muito bem no celular.
- Deixe o sistema pronto para mais de um usuário (dados separados por usuário com RLS). Por enquanto, sem planos, cobrança ou limites de assinatura.

## Stack

- Next.js (App Router) com TypeScript em modo strict.
- Tailwind CSS, com componentes acessíveis (pode usar shadcn/ui).
- Supabase: Postgres, Auth por e-mail, Storage e RLS. Migrações versionadas no repositório (Supabase CLI).
- Mapa: Leaflet (react-leaflet) com agrupamento de marcadores.
- Gráficos: Recharts.
- Validação: zod em toda entrada de API.
- Testes: Vitest para unidade e Playwright para o fluxo principal.
- Deploy: Vercel e Supabase, ambos no plano grátis.
- Os scripts de carga de dados (IBGE e CNPJ) são em Node e rodam na minha máquina, fora da Vercel.

Cuidado com o limite de tempo das funções na Vercel: uma consulta à Overpass pode levar dezenas de segundos. Escolha uma solução e me explique. Exemplos: chamar a Overpass direto do navegador (se ela aceitar CORS; confirme) ou fazer a busca em etapas, com status.

## Fontes de dados

### IBGE: municípios e limites
- Lista oficial de municípios pela API de Localidades do IBGE (`https://servicodados.ibge.gov.br/api/v1/localidades/municipios`). Carregue todos no banco com código IBGE, nome, UF e região.
- Limites (polígonos) pela API de Malhas do IBGE, sob demanda e com cache. Use para desenhar a cidade no mapa e para recortar as buscas.
- Busca de cidade com autocomplete (nome + UF), funcionando com ou sem acento.

### OpenStreetMap (Overpass API)
É a fonte principal no começo: é grátis, tem coordenadas e às vezes telefone e site.
- Ache a área da cidade no OSM pelo código IBGE (os municípios brasileiros costumam ter a tag `IBGE:GEOCODIGO`; confirme). Se não achar, use o polígono do IBGE simplificado.
- Busque `node`, `way` e `relation` com as tags do nicho e peça o centro dos polígonos para ter coordenadas.
- Uma consulta por vez, com timeout configurável. Em erro 429 ou 504, tente de novo com espera crescente. O endpoint deve ser configurável, porque existe mais de uma instância pública.
- Guarde o resultado de cada busca (cidade + nicho + região) por 7 dias, com um botão "Atualizar".
- Busca por bairro: em muitas cidades, inclusive no Rio, os bairros existem no OSM como limites administrativos. Use isso para buscar por bairro e, quando der, para preencher o bairro de cada empresa.
- Mostre "© colaboradores do OpenStreetMap" no mapa e no rodapé dos resultados.

### CNPJ da Receita Federal (dados abertos)
Fica para uma fase separada. É a base pública de todas as empresas do país, atualizada todo mês. Antes de codar, confira a URL atual e o dicionário de dados oficial no portal de dados abertos da Receita.
- O script de carga (ETL) é em Node e lê os arquivos em streaming, porque eles são grandes (CSV em latin1, separado por ";"). Ele deve:
  - pegar só estabelecimentos ativos;
  - pegar só os CNAEs mapeados nos nichos (CNAE principal por padrão; secundário como opção);
  - pegar só as UFs que eu escolher (começar pelo RJ) e só empresas abertas nos últimos N anos (configurável, padrão 5);
  - converter o código de município da Receita para o código IBGE, porque a Receita usa uma tabela própria. Faça o casamento por nome + UF sem acento e liste os que não casarem;
  - não importar o arquivo de sócios.
- No MEI, a razão social costuma terminar com o CPF do dono. Tire esses números; nunca guarde nem mostre CPF. Prefira o nome fantasia.
- Muitos telefones da Receita são do contador. Se o mesmo telefone ou e-mail aparece em 5 ou mais CNPJs diferentes:
  - marque como "provável contador";
  - baixe a pontuação;
  - esconda o botão de WhatsApp por padrão, com opção de mostrar.
- A Receita não tem coordenadas. Não geocodifique tudo de uma vez. Geocodifique sob demanda (ao abrir o mapa ou o lead) pelo Nominatim, respeitando a política de uso: fila de uma requisição por segundo, User-Agent identificado e cache no banco. Empresa sem coordenada aparece na lista, mas não no mapa.
- Antes de rodar a carga, me diga quanto espaço ela vai ocupar no disco e no banco. O plano grátis do Supabase tem limite de tamanho.

### Google Places (opcional, desligado por padrão)
- Só no servidor, com a chave no `.env.local`. Use máscara de campos para pagar só o necessário: nome, endereço, coordenadas, telefone, site, nota, número de avaliações, status e link do Maps.
- Limite diário de chamadas configurável, com contador de uso na tela de configurações.
- Respeite os termos do Google sobre o que pode ser guardado e por quanto tempo (confira; o place_id pode ser guardado).

### Unificação das fontes
- Uma mesma empresa vinda de fontes diferentes vira um registro só quando tem:
  - o mesmo telefone normalizado;
  - ou o mesmo CNPJ;
  - ou nome parecido (sem acento e sem "ltda", "me", "eireli") a menos de 100 m.
- Cada empresa guarda de quais fontes veio.

## Catálogo de nichos: 59 em 9 categorias

Fica num arquivo de dados com seed, fácil de editar. Cada nicho tem:
- nome, categoria e ícone;
- tags do OSM e palavras-chave no nome, para separar nichos que usam a mesma tag (ex.: auto elétrica dentro de `shop=car_repair`);
- subclasses CNAE. Preencha pela tabela oficial de subclasses CNAE (CONCLA/IBGE) e me mostre o mapeamento completo para revisão antes de usar. Exemplos do formato: oficina mecânica 4520-0/01; cabeleireiros 9602-5/01; restaurantes 5611-2/01; odontologia 8630-5/04; veterinária 7500-1/00;
- 3 variações de mensagem de WhatsApp;
- uma lista padrão de serviços para o gerador de site;
- o modelo de site sugerido.

As tags abaixo são sugestões; confira no wiki do OSM.

**Automotivo (8):** oficina mecânica (`shop=car_repair`); auto elétrica (`shop=car_repair` + nome com "elétrica"); funilaria e pintura (`shop=car_repair` + "funilaria", "lanternagem", "pintura"); borracharia (`shop=tyres`); alinhamento e balanceamento (`shop=tyres` ou `shop=car_repair` + "alinhamento"); lava-jato e estética automotiva (`amenity=car_wash`); autopeças (`shop=car_parts`); autoescola (`amenity=driving_school`).

**Beleza e estética (7):** salão de beleza (`shop=hairdresser`); barbearia (`shop=hairdresser` com `hairdresser=barber` ou nome com "barbearia"/"barber"); manicure e nail design (`shop=beauty` + `beauty=nails`); clínica de estética (`shop=beauty`); sobrancelha e cílios (`shop=beauty` + "sobrancelha", "cílios"); estúdio de tatuagem (`shop=tattoo`); cosméticos e perfumaria (`shop=cosmetics`, `shop=perfumery`).

**Saúde (8):** dentista (`amenity=dentist`); clínica médica (`amenity=clinic`, `amenity=doctors`); fisioterapia (`healthcare=physiotherapist`); psicologia (`healthcare=psychotherapist` ou nome com "psicólog"); nutrição (`healthcare=*` ou `amenity=clinic` + nome com "nutri"); ótica (`shop=optician`); fonoaudiologia (`healthcare=speech_therapist`); farmácia independente (`amenity=pharmacy`, com filtro forte de redes).

**Pets (4):** pet shop (`shop=pet`); banho e tosa (`shop=pet_grooming`); clínica veterinária (`amenity=veterinary`); hotel e creche para cães (`amenity=animal_boarding`).

**Alimentação (8):** restaurante (`amenity=restaurant`); lanchonete (`amenity=fast_food`); pizzaria (`cuisine=pizza`); hamburgueria (`cuisine=burger`); padaria e confeitaria (`shop=bakery`, `shop=pastry`); açaí e sorveteria (`amenity=ice_cream` ou nome com "açaí"); marmitaria (`amenity=restaurant`/`fast_food` + nome com "marmita", "quentinha"); bar (`amenity=bar`, `amenity=pub`).

**Casa e construção (8):** material de construção (`shop=hardware`, `shop=doityourself`); eletricista (`craft=electrician`); encanador (`craft=plumber`); pintor (`craft=painter`); vidraçaria (`shop=glaziery`); serralheria (`craft=metal_construction`); marcenaria e móveis planejados (`craft=carpenter`, `shop=furniture` + "planejad"); ar-condicionado (`craft=hvac`).

**Serviços profissionais (6):** advocacia (`office=lawyer`); contabilidade (`office=accountant`); imobiliária (`office=estate_agent`); despachante (`office=*` ou nome com "despachante"); fotografia (`craft=photographer`); gráfica (`shop=copyshop`, `craft=printer`).

**Educação e esporte (5):** academia (`leisure=fitness_centre`); escola de idiomas (`amenity=language_school`); reforço escolar (`amenity=prep_school` ou nome com "reforço", "explicadora"); dança e lutas (`amenity=dancing_school`, `sport=martial_arts`); creche e educação infantil (`amenity=kindergarten`, `amenity=childcare`).

**Comércio e assistência técnica (5):** loja de roupas (`shop=clothes`); assistência de celular (`shop=mobile_phone`); assistência de informática (`shop=computer`); floricultura (`shop=florist`); chaveiro (`shop=locksmith`, `craft=key_cutter`).

## Funcionalidades

### 1. Busca
- Escolho UF, cidade, nicho (ou uma categoria inteira) e a região: cidade inteira, um ou mais bairros, ou um raio desenhado no mapa.
- Estado inteiro só na fonte CNPJ. Na Overpass pública, uma busca desse tamanho é pesada demais.
- Mostre o progresso por fonte ("OpenStreetMap: 42 encontradas") e erros claros, que digam o que fazer. Exemplo: "A busca demorou demais. Tente um bairro menor ou clique em Tentar de novo."
- Histórico das minhas buscas, que posso reabrir sem consultar as fontes de novo (usando o cache).
- Empresas que já estão no meu CRM aparecem com o status. As marcadas como "Não quer contato" nunca aparecem de novo.

### 2. Classificação de site
Cada empresa recebe uma classe, com o motivo visível:
- **Sem site:** nenhuma fonte indica site.
- **Só redes:** só Instagram, Facebook, Linktree, link de WhatsApp ou marketplace (iFood, Booksy etc.). Vale também quando o campo de site do OSM aponta para instagram.com.
- **Verificar:** a empresa tem e-mail com domínio próprio (não gmail, hotmail, outlook, yahoo, bol, uol etc.). Nesse caso, confira no servidor, com timeout curto, se o domínio abre um site. Se abrir, a empresa passa para "Tem site".
- **Tem site:** escondida por padrão.

Deixe este aviso sempre visível nos resultados: "‘Sem site’ quer dizer que não achamos site nas fontes consultadas. Confira no Google antes de mandar mensagem."

### 3. Filtro de redes e franquias
As redes ficam fora da lista principal, numa aba "Redes e franquias", com o motivo. Conta como rede:
- no OSM, ter `brand` ou `brand:wikidata`;
- ter o nome numa lista de marcas conhecidas. A lista fica num arquivo editável e pode partir dos dados abertos do name-suggestion-index (confira a licença);
- no CNPJ, a mesma raiz (8 primeiros dígitos) com 3 ou mais estabelecimentos ativos;
- o mesmo nome fantasia em 3 ou mais CNPJs diferentes no estado.

Posso marcar "não é rede" para corrigir um caso.

### 4. Lista, filtros e pontuação
- Cada empresa mostra: nome, nicho, bairro, endereço, telefone (dizendo se é celular), classe de site, fontes, pontuação e status no CRM.
- Filtros: categoria e nicho, classe de site, só com celular, com e-mail, fonte, aberta há até X anos (CNPJ), bairro, pontuação mínima, esconder quem já está no CRM, mostrar redes e busca por texto.
- Ordenação: pontuação, nome, data de abertura ou distância de um ponto.
- Pontuação de 0 a 100, com a explicação visível ao tocar ou passar o mouse. Pesos num arquivo de configuração:
  - somam pontos: não ter site, ter celular, aparecer em mais de uma fonte, ter aberto recentemente;
  - tiram pontos: telefone de contador, dados incompletos.
- Ações em massa: adicionar ao CRM e exportar CSV.
- A lista deve aguentar alguns milhares de linhas (paginação ou rolagem infinita).

### 5. Mapa
- No computador, lista e mapa lado a lado; no celular, um botão alterna entre os dois.
- Contorno da cidade ou do bairro pesquisado, marcadores agrupados e cor por classe de site ou por status no CRM.
- Clicar no marcador abre o cartão da empresa, com as mesmas ações da lista.
- Tiles do OSM com atribuição. Deixe fácil trocar de provedor de tiles se o uso crescer.

### 6. Links para achar o contato
Cada empresa tem:
- link do Google Maps (`https://www.google.com/maps/search/?api=1&query=` com nome + endereço);
- busca no Google por "nome + bairro + cidade";
- busca do Instagram pelo Google (`site:instagram.com "nome" cidade`);
- o site da empresa, se houver.

São só links para eu abrir. Não faça scraping do Google nem do Instagram.

### 7. WhatsApp com mensagem pronta
- O botão só aparece para celular válido. Regras de normalização:
  - tirar +55, o zero da frente e os símbolos;
  - o DDD precisa ser válido;
  - celular tem 9 dígitos começando por 9;
  - número antigo de 8 dígitos começando por 6, 7, 8 ou 9 recebe o 9 na frente e fica marcado como "inferido".
- O botão abre o `wa.me` com a mensagem do nicho preenchida pelas variáveis {empresa}, {bairro}, {cidade}, {meu_nome} e {link_previa}. Alterne entre as 3 variações para as mensagens não saírem iguais.
- Toda mensagem padrão:
  - diz quem eu sou;
  - cita algo real do negócio, quando houver;
  - oferece algo concreto;
  - termina com a opção de parar ("Se não tiver interesse, é só avisar que não mando mais.").
  Nada de urgência falsa.
- Nas configurações, posso editar os modelos por nicho. Também posso editar o texto antes de abrir a conversa.
- O envio é sempre manual: o sistema só abre a conversa. Nunca automatize o envio.
- Depois do clique, pergunte "Você enviou?". Se sim, o status passa para "Contatado" e o envio entra no histórico.
- Aviso quando eu passar do meu limite diário de mensagens (configurável, padrão 20).

### 8. Exportar CSV
- Exporta a lista filtrada ou os leads do CRM.
- UTF-8 com BOM, separador ";" e datas em dd/mm/aaaa, para abrir direto no Excel em português.
- Colunas: nome, nicho, categoria, endereço, bairro, cidade, UF, CEP, telefone, é celular, link do WhatsApp, e-mail, CNPJ, aberta em, classe de site, é rede, pontuação, status, links (Maps, Google, Instagram), fontes, latitude, longitude.

### 9. CRM (Meus leads)
- Etapas: Novo, Contatado, Respondeu, Prévia enviada, Negociando e Fechado, além de Perdido e Não quer contato.
- Cada lead tem: dados da empresa, status, valor de criação e mensalidade, próxima ação com data (follow-up), tags e notas.
- Histórico automático, com data e hora: adicionado, WhatsApp aberto, mensagem enviada, status alterado, nota, prévia criada, prévia aberta e clique em "Quero esse site".
- Visão em lista e em colunas (kanban), com arrastar entre etapas.
- "Não quer contato":
  - bloqueia o WhatsApp;
  - tira a empresa das buscas futuras;
  - vai para uma lista de bloqueio guardada só como hash do telefone, que continua valendo mesmo se eu apagar o lead.
- Follow-up: um único lembrete, de 4 a 7 dias depois do primeiro contato sem resposta.

### 10. Gerador de site (10 modelos)
- A partir de um lead, gero o site da empresa com os dados dela.
- São 10 modelos bem diferentes entre si, um para cada tipo de negócio: oficina, saúde, beleza, barbearia, restaurante e delivery, pet, serviços técnicos de casa, profissional liberal, loja, e educação ou academia.
- O modelo de oficina parte do meu site modelo: `C:\Users\mtmat\OneDrive\Documentos\Projetos\Oficinas Mecanica\site-oficina\index.html`. A ideia central dele é o formulário de sintomas que monta a mensagem do WhatsApp. Crie algo equivalente para os outros nichos (ex.: escolher o serviço e o melhor horário).
- Personalização: paleta pronta ou cor própria, 5 pares de fontes, seções que posso ligar e desligar, textos e lista de serviços editáveis, envio de logo e fotos.
- Use só dados reais da empresa. O que não for conhecido vira um campo marcado para eu preencher, nunca algo inventado. Nada de avaliações, anos de experiência, preços, garantias ou prêmios inventados.
- Cada site tem:
  - uma página só, pensada primeiro para o celular, rápida e acessível;
  - title e description com nicho, bairro e cidade;
  - tags Open Graph e dados estruturados LocalBusiness (JSON-LD);
  - mapa incorporado e botão de WhatsApp.
- No editor, pré-visualização ao vivo em tamanho de celular e de computador.

### 11. Link de prévia com contador
- O site gerado é publicado num link `/p/<código aleatório>`, servido pelo próprio sistema e com `noindex`.
- Na prévia aparecem:
  - uma faixa discreta "Prévia feita por {meu_nome}";
  - um botão fixo "Quero esse site", que abre o MEU WhatsApp com "Oi, {meu_nome}! Vi a prévia do site da {empresa} e quero esse site."
- Regras do contador:
  - conte as visitas por um script no navegador, não pelo acesso ao servidor. Quando eu mando o link no WhatsApp, o próprio WhatsApp acessa a página para montar a prévia do link, e isso não pode contar como visita;
  - ignore user agents de robôs conhecidos;
  - não conte as minhas visitas (quando estou logado);
  - guarde só a data e hora, o tipo de evento (visita ou clique), o tipo de aparelho e um identificador anônimo do dia (hash com um sal que muda todo dia). Nunca guarde IP.
- No lead e no dashboard aparecem: total de visitas, visitantes únicos, última visita e cliques em "Quero esse site". Cada clique em "Quero esse site" vira um alerta no dashboard.
- Posso desativar o link ou definir uma validade (padrão 30 dias).

### 12. Baixar o site ou levar para o Lovable
- Baixar o site como um `index.html` único (CSS e JS embutidos) ou como .zip com imagens, pronto para Netlify, Vercel ou GitHub Pages. A versão baixada sai sem a faixa de prévia e sem o script do contador.
- Gerar um prompt para o Lovable com as mesmas escolhas: dados da empresa, modelo, cores em hexadecimal, fontes, seções, serviços e o funcionamento do botão de WhatsApp, além da regra de não inventar informação.

### 13. Dashboard de vendas
- Faturamento do mês, separado em criações fechadas no mês e mensalidades ativas (receita recorrente).
- Meta do mês, editável, com barra de progresso.
- Funil do período: quantos leads em cada etapa e a conversão entre elas.
- "Esperando sua resposta", o primeiro bloco da tela. Reúne:
  - leads em "Respondeu" sem ação minha há mais de X horas;
  - cliques em "Quero esse site";
  - follow-ups vencidos.
- Atividade da semana: mensagens enviadas, prévias criadas e visitas nas prévias.
- Filtro de período.

### 14. Configurações
- Meu nome, meu WhatsApp e a assinatura das mensagens.
- Preço padrão de criação e de mensalidade, meta mensal e limite diário de mensagens.
- Modelos de mensagem por nicho.
- Fontes ligadas ou desligadas, endpoint da Overpass, chave e limite do Google Places.

## Regras de dados e privacidade

- Só dados públicos de empresas. Não buscar nem guardar dados pessoais dos donos: CPF, sócios ou telefone pessoal que não esteja público como telefone da empresa.
- O contato é comercial, entre empresas. Toda mensagem permite parar, e o bloqueio vale para sempre.
- Se uma empresa pedir, posso apagar os dados dela, mantendo só o hash do telefone na lista de bloqueio.
- Página "Fontes de dados" com a atribuição de OSM, IBGE e Receita, e atribuição também no rodapé do mapa.
- RLS em todas as tabelas do usuário. As prévias públicas mostram só o que está no site.
- Limite de requisições no endpoint do contador.

## Modelo de dados (sugestão; pode melhorar)

- `profiles`: configurações do usuário.
- `municipalities`: código IBGE, nome, UF, código da Receita, área no OSM, bbox.
- `niches`: categoria, nome, tags OSM, palavras-chave, CNAEs, mensagens, serviços, modelo sugerido.
- `businesses`: dados unificados, classe de site e motivo, se é rede e motivo, telefones normalizados, coordenadas, fontes, pontuação, ids de origem (osm_id, cnpj, place_id).
- `searches` e `search_results`: parâmetros, cache, validade.
- `leads`: usuário, empresa, status, valores, follow-up, tags.
- `lead_notes` e `lead_events`: notas e histórico.
- `sites`: lead, modelo, cores, fontes, seções, conteúdo, HTML gerado, código da prévia, ativo, validade.
- `preview_events`: site, tipo, aparelho, hash anônimo, data.
- `blocklist`: hash do telefone, data.

## Fases

1. **Base:** projeto, Supabase, login, layout, configurações, carga dos municípios do IBGE e do catálogo de nichos. Me mostre o mapeamento de CNAE para revisão.
2. **Busca no OSM:**
   - busca por cidade, bairro e raio;
   - classificação de site e filtro de redes;
   - lista com filtros e pontuação;
   - links de contato, WhatsApp e CSV.
   Ao fim desta fase, faça o primeiro deploy, para eu já usar no celular. Depois disso, publique a cada fase.
3. **Mapa.**
4. **CRM:** leads, etapas, kanban, notas, histórico, follow-up e bloqueio.
5. **Gerador de site:** os 10 modelos, o editor, o download e o prompt do Lovable. Comece pelo modelo de oficina e me mostre antes de fazer os outros 9.
6. **Prévia com contador** e botão "Quero esse site".
7. **Dashboard.**
8. **CNPJ da Receita:** ETL, unificação com o OSM, telefone de contador e geocodificação sob demanda.
9. **Google Places** (opcional).

## Testes e critério de pronto

- Testes de unidade para:
  - normalização de telefone e detecção de celular;
  - classificação de site e detecção de rede;
  - unificação de duplicadas e pontuação;
  - CSV (BOM, ";" e acentos);
  - montagem da mensagem de WhatsApp;
  - contador ignorando robôs.
- Um teste de ponta a ponta: login → busca → adicionar ao CRM → gerar site → abrir prévia → contador sobe → clique em "Quero esse site" aparece no dashboard.
- Teste real ao fim da fase 2: oficinas mecânicas na Zona Norte do Rio de Janeiro (Engenho da Rainha, Inhaúma, Pilares, Méier, Engenho Novo). Compare com esta lista, que achei pelo Google Maps, e me diga quantas a busca encontrou: Mecânico Bruno Garagem 39, Auto Mecânica Cicleyton, MFGARAGE, JRA Rio Mecânica, FARO Complexo Automotivo, Oficina Manuelzinho, Xodó Auto Center, Auto Center Stop Car.
- Tudo precisa funcionar bem numa tela de celular de 390 px de largura.
