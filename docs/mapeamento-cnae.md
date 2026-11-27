# Mapeamento de nichos para CNAE (para revisão)

Fonte: https://servicodados.ibge.gov.br/api/v2/cnae/subclasses
Gerado por `npm run relatorio:cnae` em 27/11/2026.

Edite os códigos em `data/niches/` e rode o comando de novo.

**Regra de desempate:** quando dois nichos usam o mesmo código, vence o que exige
palavra no nome; o nicho sem exigência fica com o restante.

## Automotivo

| Nicho | CNAE | Descrição oficial | Exige no nome |
|---|---|---|---|
| Oficina mecânica | 4520-0/01 | SERVIÇOS DE MANUTENÇÃO E REPARAÇÃO MECÂNICA DE VEÍCULOS AUTOMOTORES | — |
| Auto elétrica | 4520-0/03 | SERVIÇOS DE MANUTENÇÃO E REPARAÇÃO ELÉTRICA DE VEÍCULOS AUTOMOTORES | — |
| Funilaria e pintura | 4520-0/02 | SERVIÇOS DE LANTERNAGEM OU FUNILARIA E PINTURA DE VEÍCULOS AUTOMOTORES | — |
| Borracharia | 4520-0/06 | SERVIÇOS DE BORRACHARIA PARA VEÍCULOS AUTOMOTORES | — |
| Alinhamento e balanceamento | 4520-0/04 | SERVIÇOS DE ALINHAMENTO E BALANCEAMENTO DE VEÍCULOS AUTOMOTORES | — |
| Lava-jato e estética automotiva | 4520-0/05 | SERVIÇOS DE LAVAGEM, LUBRIFICAÇÃO E POLIMENTO DE VEÍCULOS AUTOMOTORES | — |
| Autopeças | 4530-7/03 | COMÉRCIO A VAREJO DE PEÇAS E ACESSÓRIOS NOVOS PARA VEÍCULOS AUTOMOTORES | — |
|  | 4530-7/04 | COMÉRCIO A VAREJO DE PEÇAS E ACESSÓRIOS USADOS PARA VEÍCULOS AUTOMOTORES | — |
| Autoescola | 8599-6/01 | FORMAÇÃO DE CONDUTORES | — |

- **Borracharia:** A venda de pneus (4530-7/05) ficou de fora por ser comércio.

## Beleza e estética

| Nicho | CNAE | Descrição oficial | Exige no nome |
|---|---|---|---|
| Salão de beleza | 9602-5/01 | CABELEIREIROS, MANICURE E PEDICURE | — |
| Barbearia | 9602-5/01 | CABELEIREIROS, MANICURE E PEDICURE | barbearia, barber, barbeiro |
| Manicure e nail design | 9602-5/01 | CABELEIREIROS, MANICURE E PEDICURE | manicure, nail, esmalteria, unha |
| Clínica de estética | 9602-5/02 | ATIVIDADES DE ESTÉTICA E OUTROS SERVIÇOS DE CUIDADOS COM A BELEZA | — |
| Sobrancelha e cílios | 9602-5/02 | ATIVIDADES DE ESTÉTICA E OUTROS SERVIÇOS DE CUIDADOS COM A BELEZA | sobrancelha, cilios |
| Estúdio de tatuagem | 9609-2/06 | SERVIÇOS DE TATUAGEM E COLOCAÇÃO DE PIERCING | — |
| Cosméticos e perfumaria | 4772-5/00 | COMÉRCIO VAREJISTA DE COSMÉTICOS, PRODUTOS DE PERFUMARIA E DE HIGIENE PESSOAL | — |

## Saúde

| Nicho | CNAE | Descrição oficial | Exige no nome |
|---|---|---|---|
| Dentista | 8630-5/04 | ATIVIDADE ODONTOLÓGICA | — |
| Clínica médica | 8630-5/03 | ATIVIDADE MÉDICA AMBULATORIAL RESTRITA A CONSULTAS | — |
|  | 8630-5/02 | ATIVIDADE MÉDICA AMBULATORIAL COM RECURSOS PARA REALIZAÇÃO DE EXAMES COMPLEMENTARES | — |
|  | 8630-5/01 | ATIVIDADE MÉDICA AMBULATORIAL COM RECURSOS PARA REALIZAÇÃO DE PROCEDIMENTOS CIRÚRGICOS | — |
| Fisioterapia | 8650-0/04 | ATIVIDADES DE FISIOTERAPIA | — |
| Psicologia | 8650-0/03 | ATIVIDADES DE PSICOLOGIA E PSICANÁLISE | — |
| Nutrição | 8650-0/02 | ATIVIDADES DE PROFISSIONAIS DA NUTRIÇÃO | — |
| Ótica | 4774-1/00 | COMÉRCIO VAREJISTA DE ARTIGOS DE ÓPTICA | — |
| Fonoaudiologia | 8650-0/06 | ATIVIDADES DE FONOAUDIOLOGIA | — |
| Farmácia independente | 4771-7/01 | COMÉRCIO VAREJISTA DE PRODUTOS FARMACÊUTICOS, SEM MANIPULAÇÃO DE FÓRMULAS | — |
|  | 4771-7/02 | COMÉRCIO VAREJISTA DE PRODUTOS FARMACÊUTICOS, COM MANIPULAÇÃO DE FÓRMULAS | — |
|  | 4771-7/03 | COMÉRCIO VAREJISTA DE PRODUTOS FARMACÊUTICOS HOMEOPÁTICOS | — |

- **Farmácia independente:** Redes são separadas pelo filtro de redes na fase 2.

## Pets

| Nicho | CNAE | Descrição oficial | Exige no nome |
|---|---|---|---|
| Pet shop | 4789-0/04 | COMÉRCIO VAREJISTA DE ANIMAIS VIVOS E DE ARTIGOS E ALIMENTOS PARA ANIMAIS DE ESTIMAÇÃO | — |
| Banho e tosa | 9609-2/08 | HIGIENE E EMBELEZAMENTO DE ANIMAIS DOMÉSTICOS | — |
| Clínica veterinária | 7500-1/00 | ATIVIDADES VETERINÁRIAS | — |
| Hotel e creche para cães | 9609-2/07 | ALOJAMENTO DE ANIMAIS DOMÉSTICOS | — |

- **Banho e tosa:** A lista oficial do CNAE coloca alguns pet shops de serviço neste código.

## Alimentação

| Nicho | CNAE | Descrição oficial | Exige no nome |
|---|---|---|---|
| Restaurante | 5611-2/01 | RESTAURANTES E SIMILARES | — |
| Lanchonete | 5611-2/03 | LANCHONETES, CASAS DE CHÁ, DE SUCOS E SIMILARES | — |
| Pizzaria | 5611-2/01 | RESTAURANTES E SIMILARES | pizza |
|  | 5611-2/03 | LANCHONETES, CASAS DE CHÁ, DE SUCOS E SIMILARES | pizza |
|  | 5620-1/04 | FORNECIMENTO DE ALIMENTOS PREPARADOS PREPONDERANTEMENTE PARA CONSUMO DOMICILIAR | pizza |
| Hamburgueria | 5611-2/01 | RESTAURANTES E SIMILARES | hamburg, burger |
|  | 5611-2/03 | LANCHONETES, CASAS DE CHÁ, DE SUCOS E SIMILARES | hamburg, burger |
|  | 5620-1/04 | FORNECIMENTO DE ALIMENTOS PREPARADOS PREPONDERANTEMENTE PARA CONSUMO DOMICILIAR | hamburg, burger |
| Padaria e confeitaria | 4721-1/02 | PADARIA E CONFEITARIA COM PREDOMINÂNCIA DE REVENDA | — |
|  | 1091-1/02 | FABRICAÇÃO DE PRODUTOS DE PADARIA E CONFEITARIA COM PREDOMINÂNCIA  DE PRODUÇÃO PRÓPRIA | — |
| Açaí e sorveteria | 5611-2/03 | LANCHONETES, CASAS DE CHÁ, DE SUCOS E SIMILARES | acai, sorvet, gelato |
|  | 4729-6/99 | COMÉRCIO VAREJISTA DE PRODUTOS ALIMENTÍCIOS EM GERAL OU ESPECIALIZADO EM PRODUTOS ALIMENTÍCIOS NÃO ESPECIFICADOS ANTERIORMENTE | acai |
| Marmitaria | 5620-1/04 | FORNECIMENTO DE ALIMENTOS PREPARADOS PREPONDERANTEMENTE PARA CONSUMO DOMICILIAR | — |
|  | 5611-2/01 | RESTAURANTES E SIMILARES | marmit, quentinha |
|  | 5611-2/03 | LANCHONETES, CASAS DE CHÁ, DE SUCOS E SIMILARES | marmit, quentinha |
| Bar | 5611-2/04 | BARES E OUTROS ESTABELECIMENTOS ESPECIALIZADOS EM SERVIR BEBIDAS, SEM ENTRETENIMENTO | — |
|  | 5611-2/05 | BARES E OUTROS ESTABELECIMENTOS ESPECIALIZADOS EM SERVIR BEBIDAS, COM ENTRETENIMENTO | — |

- **Açaí e sorveteria:** A fabricação de sorvetes (1053-8/00) ficou de fora por ser indústria.

## Casa e construção

| Nicho | CNAE | Descrição oficial | Exige no nome |
|---|---|---|---|
| Material de construção | 4744-0/01 | COMÉRCIO VAREJISTA DE FERRAGENS E FERRAMENTAS | — |
|  | 4744-0/05 | COMÉRCIO VAREJISTA DE MATERIAIS DE CONSTRUÇÃO NÃO ESPECIFICADOS ANTERIORMENTE | — |
|  | 4744-0/99 | COMÉRCIO VAREJISTA DE MATERIAIS DE CONSTRUÇÃO EM GERAL | — |
| Eletricista | 4321-5/00 | INSTALAÇÃO E MANUTENÇÃO ELÉTRICA | — |
| Encanador | 4322-3/01 | INSTALAÇÕES HIDRÁULICAS, SANITÁRIAS E DE GÁS | — |
| Pintor | 4330-4/04 | SERVIÇOS DE PINTURA DE EDIFÍCIOS EM GERAL | — |
| Vidraçaria | 4743-1/00 | COMÉRCIO VAREJISTA DE VIDROS | — |
| Serralheria | 2542-0/00 | FABRICAÇÃO DE ARTIGOS DE SERRALHERIA, EXCETO ESQUADRIAS | — |
|  | 2512-8/00 | FABRICAÇÃO DE ESQUADRIAS DE METAL | — |
| Marcenaria e móveis planejados | 3101-2/00 | FABRICAÇÃO DE MÓVEIS COM PREDOMINÂNCIA DE MADEIRA | — |
| Ar-condicionado | 4322-3/02 | INSTALAÇÃO E MANUTENÇÃO DE SISTEMAS CENTRAIS DE AR CONDICIONADO, DE VENTILAÇÃO E REFRIGERAÇÃO | — |
|  | 4321-5/00 | INSTALAÇÃO E MANUTENÇÃO ELÉTRICA | ar condicionado, refrigeracao, climatizacao |
|  | 9521-5/00 | REPARAÇÃO E MANUTENÇÃO DE EQUIPAMENTOS ELETROELETRÔNICOS DE USO PESSOAL E DOMÉSTICO | ar condicionado, refrigeracao, climatizacao |

- **Ar-condicionado:** Quem instala ar residencial costuma estar em outros códigos; por isso as regras por nome.

## Serviços profissionais

| Nicho | CNAE | Descrição oficial | Exige no nome |
|---|---|---|---|
| Advocacia | 6911-7/01 | SERVIÇOS ADVOCATÍCIOS | — |
| Contabilidade | 6920-6/01 | ATIVIDADES DE CONTABILIDADE | — |
|  | 6920-6/02 | ATIVIDADES DE CONSULTORIA E AUDITORIA CONTÁBIL E TRIBUTÁRIA | — |
| Imobiliária | 6821-8/01 | CORRETAGEM NA COMPRA E VENDA E AVALIAÇÃO DE IMÓVEIS | — |
|  | 6821-8/02 | CORRETAGEM NO ALUGUEL DE IMÓVEIS | — |
|  | 6822-6/00 | GESTÃO E ADMINISTRAÇÃO DA PROPRIEDADE IMOBILIARIA | — |
| Despachante | 8299-7/99 | OUTRAS ATIVIDADES DE SERVIÇOS PRESTADOS PRINCIPALMENTE ÀS EMPRESAS NÃO ESPECIFICADAS ANTERIORMENTE | despachante |
| Fotografia | 7420-0/01 | ATIVIDADES DE PRODUÇÃO DE FOTOGRAFIAS, EXCETO AÉREA E SUBMARINA | — |
| Gráfica | 1813-0/01 | IMPRESSÃO DE MATERIAL PARA USO PUBLICITÁRIO | — |
|  | 1813-0/99 | IMPRESSÃO DE MATERIAL PARA OUTROS USOS | — |
|  | 8219-9/01 | FOTOCÓPIAS | — |

- **Despachante:** 8299-7/99 é um código muito genérico: só vale com 'despachante' no nome.

## Educação e esporte

| Nicho | CNAE | Descrição oficial | Exige no nome |
|---|---|---|---|
| Academia | 9313-1/00 | ATIVIDADES DE CONDICIONAMENTO FÍSICO | — |
| Escola de idiomas | 8593-7/00 | ENSINO DE IDIOMAS | — |
| Reforço escolar | 8599-6/99 | OUTRAS ATIVIDADES DE ENSINO NÃO ESPECIFICADAS ANTERIORMENTE | reforco, explicadora, aulas particulares |
| Dança e lutas | 8592-9/01 | ENSINO DE DANÇA | — |
|  | 8591-1/00 | ENSINO DE ESPORTES | luta, jiu, judo, karate, capoeira, muay, boxe, taekwondo, kung fu, artes marciais |
| Creche e educação infantil | 8511-2/00 | EDUCAÇÃO INFANTIL - CRECHE | — |
|  | 8512-1/00 | EDUCAÇÃO INFANTIL - PRÉESCOLA | — |

- **Reforço escolar:** 8599-6/99 é genérico: só vale com palavras de reforço no nome.
- **Dança e lutas:** 8591-1/00 inclui qualquer ensino de esporte: só vale com nome de luta.

## Comércio e assistência técnica

| Nicho | CNAE | Descrição oficial | Exige no nome |
|---|---|---|---|
| Loja de roupas | 4781-4/00 | COMÉRCIO VAREJISTA DE ARTIGOS DO VESTUÁRIO E ACESSÓRIOS | — |
| Assistência de celular | 9512-6/00 | REPARAÇÃO E MANUTENÇÃO DE EQUIPAMENTOS DE COMUNICAÇÃO | — |
|  | 4752-1/00 | COMÉRCIO VAREJISTA ESPECIALIZADO DE EQUIPAMENTOS DE TELEFONIA E COMUNICAÇÃO | assistencia, conserto, reparo |
| Assistência de informática | 9511-8/00 | REPARAÇÃO E MANUTENÇÃO DE COMPUTADORES E DE EQUIPAMENTOS PERIFÉRICOS | — |
| Floricultura | 4789-0/02 | COMÉRCIO VAREJISTA DE PLANTAS E FLORES NATURAIS | — |
| Chaveiro | 9529-1/02 | CHAVEIROS | — |
