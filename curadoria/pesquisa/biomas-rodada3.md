# Biomas que faltavam, rodada 3

Das 466 espécies do catálogo sem bioma, **137 agora têm bioma com fonte** e 329 continuam sem. Os dados estão em `biomas-rodada3.json`, no formato de `biomas-extra.json`. Nenhuma das 137 já estava lá.

## De onde veio

| Caminho | Espécies |
|---|---|
| Artigo ou revisão que trata da espécie (título, resumo ou texto da espécie no GBIF) | 43 |
| Avaliação de risco do CNCFlora | 36 |
| Flora de 2021, sob o nome antigo da mesma planta | 25 |
| Flora de hoje, sob o nome antigo da mesma planta | 16 |
| Calculado por coletas de herbário, espécie sem estados na Flora | 14 |
| Calculado por coletas de herbário, espécie com estados na Flora | 3 |

- **Mesma planta, nome antigo:** só vale quando os dois nomes têm o mesmo nome de origem (basiônimo), conferido com autor. Da Flora de 2021 só entrou quem tinha um único bioma.
- **Herbário com estados:** mesmo método e mesmos cortes já aceitos (4 locais e 10%).
- **Herbário sem estados:** o corte já aceito (5 locais e 10%) acertou só 91,8% no teste. Usei um mais duro: 5 locais e pelo menos metade dos locais. Por isso a lista de biomas pode estar incompleta. Exemplos: *Gymnanthes serrata* tem 6 de 35 locais no Pampa e *Erythroxylum nummularia* tem 20 locais na Mata Atlântica.
- As 17 calculadas têm `calculado: true`.

## Acerto medido em espécies com bioma já conhecido

| Método | Acerto | Espécies no teste |
|---|---|---|
| Herbário com estados | 96,2% | 110 |
| Herbário sem estados, corte mais duro | 98,9% | 91 |
| Flora de 2021, mesma planta, um só bioma | 97,6% | 337 |

Ressalva: escolhi o corte mais duro vendo as duas amostras ao mesmo tempo, então os 98,9% podem ser um pouco otimistas.

**Amostra de 30 reconferida na fonte: 29 certas e 1 errada.** A errada era *Justicia brandegeeana* (620017), planta de jardim nativa do México, que a Flora marca como endêmica do Brasil. Saiu da lista. Vale rever se ela deve ficar no catálogo de nativas.

## Por que 329 ficaram

O motivo é o da busca anterior em herbário; nos outros caminhos também não apareceu fonte segura.

| Motivo | Espécies |
|---|---|
| Nenhuma coleta de herbário com coordenada | 132 |
| Coletas de menos para o corte | 130 |
| O GBIF não reconhece o nome | 31 |
| Nenhuma coleta passou nos filtros | 25 |
| Só coletas do Espinhaço ou da Chapada Diamantina, onde o limite de biomas engana | 8 |
| O nome no GBIF aponta para outra planta, ou as fontes discordam | 3 |

Das 329, 105 não têm nenhum estado na Flora e 180 têm só um. O rendimento caiu: as últimas 115 buscas de artigos deram 2 espécies.

Fora por dúvida, entre outras: *Ruellia taboleirana* (o artigo diz Mata Atlântica, a maioria das coletas cai na Caatinga), *Hyptis cachimboensis*, *Persea psammophila* e *Staelia fimbriata* (a fonte não afirma o bioma da espécie), *Hymenaea brevipetiolata* e *Nymphaea pedersenii* (vários biomas em 2021, caso em que o acerto cai para 80%).

## Observações

- Há plantas duplicadas no catálogo: 16 desta lista existem na Flora em dois registros, com o nome novo e o antigo.
- *Anathallis vasconcelosiana* e *A. luteola* entraram as duas, mas um artigo de 2026 propõe juntá-las.
- Sites que proíbem acesso automático não são fonte de nenhuma entrada: IPNI, Reflora, Europe PMC e Phytotaxa (mapress). Cheguei a consultar IPNI, a API do Europe PMC, duas páginas da Phytotaxa e dois endereços `/api/` do CNCFlora antes de ver a proibição. O que veio do IPNI foi descartado, e as entradas achadas pelos outros foram confirmadas no Crossref, no OpenAlex ou nas páginas permitidas do CNCFlora.
- Os artigos foram lidos no título e no resumo, quase nunca inteiros.

Na junção ao site (24/12/2026), *Ameroglossum asperifolium* (631012) ficou de fora: a fonte só diz "provavelmente". Entraram 136.
