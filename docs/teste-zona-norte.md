# Teste real da fase 2: oficinas na Zona Norte do Rio

Data: 27/11/2026. Fonte: Overpass pública (`overpass-api.de`).
Bairros: Engenho da Rainha, Inhaúma, Pilares, Méier e Engenho Novo.
Como repetir: `node --import tsx scripts/teste-zona-norte.ts`.

## Resultado: a busca encontrou 1 das 8 oficinas

| Lista vista no Google Maps | No Radar |
|---|---|
| Xodó Auto Center | Encontrada (classificada como "Tem site", por isso fica escondida por padrão) |
| Mecânico Bruno Garagem 39 | Não está no OpenStreetMap |
| Auto Mecânica Cicleyton | Não está no OpenStreetMap |
| MFGARAGE | Não está no OpenStreetMap |
| JRA Rio Mecânica | Não está no OpenStreetMap |
| FARO Complexo Automotivo | Não está no OpenStreetMap |
| Oficina Manuelzinho | Não está no OpenStreetMap |
| Auto Center Stop Car | Não está no OpenStreetMap |

"Não está" quer dizer: uma segunda consulta, só pelo nome e com qualquer tag, num
retângulo que cobre os cinco bairros, também não achou.

## O que o mapa tem nesses bairros (categoria Automotivo)

| Tag | Lugares | Com nome |
|---|---|---|
| `shop=car_repair` | 19 | 1 |
| `shop=tyres` | 3 | 0 |
| `amenity=car_wash` | 3 | 1 |
| `amenity=driving_school` | 3 | 1 |
| `shop=car_parts` | 2 | 0 |

Dos 30 lugares, só 3 têm nome. O Radar lista apenas lugares com nome.

## Conclusão

O limite está nos dados do OpenStreetMap, não na consulta. Para esse tipo de
negócio nessa região, a fonte CNPJ (fase 8) é a que pode mudar o resultado.
Mesmo assim, o CNPJ traz razão social e nome fantasia, que nem sempre batem com
o nome usado no Google Maps.
