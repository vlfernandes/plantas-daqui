# Relatório do piloto — 10 fichas (20/12/2026)

Processo: 1 agente de extração por espécie (em paralelo) → 1 agente revisor independente por ficha → `scripts/validar_fichas.py`.

## Resultado

**10 fichas válidas · 6 curadas · 4 não curadas** — meta era ≥7. Não batemos.

> **Atualização 20/12/2026:** com a regra de "curada" por tipo de planta (abaixo, item 1), o piloto fica com **8 curadas**: entram pequizeiro e ipê-amarelo. Continuam fora o mandacaru (falta luz para o cacto adulto) e o cipó-de-são-joão (falta fonte de "precisa de suporte"). Decisões dos itens 1–3 registradas no design doc (5.4.1 e 5.4.2).

| Ficha | Curada? | sem_dados | O que faltou para curar | Alertas registrados pelo revisor |
|---|---|---|---|---|
| pitangueira | ✅ | 2 | — | invasora na Flórida; 3 divergências (rega, crescimento, calçada) |
| jabuticabeira | ✅ | 3 | — | revisor removeu artigo que tratava de outra espécie (*P. trunciflora*) |
| aroeira-pimenteira | ✅ | 3 | — | invasora fora do Brasil; folhas causam alergia; **não recomendada p/ calçada** |
| butiazeiro | ✅ | 3 | — | avaliada como **Vulnerável** (IUCN, Eslabão et al. 2022) |
| azulzinha | ✅ | 6 | — | divergência na frutificação |
| quaresmeira | ✅ | 6 | — | gênero declarado daninho no Havaí |
| pequizeiro | ❌ | 3 | **rega** | listas vermelhas PR e MT; corte proibido (Portaria IBDF 54/1987); não tolera geada |
| ipê-amarelo | ❌ | 5 | **rega** | gênero no Apêndice II da CITES; divergência de porte |
| mandacaru | ❌ | 5 | **luz** | invasor na África do Sul; espinhos de até 30 cm e alcaloides |
| cipó-de-são-joão | ❌ | 7 | **porte** (trepadeira: depende do suporte) | invasora de pastagens no Cerrado |

## Cobertura por campo (10 fichas)

| Campo | sem_dados | uma_fonte | confirmado |
|---|---|---|---|
| luz | 1 | 2 | 7 |
| rega | 2 | 6 | 2 |
| porte_m | 1 | 3 | 6 |
| crescimento | 1 | 5 | 4 |
| calcada | **6** | 4 | 0 |
| vaso_ou_chao | 3 | 3 | 4 |
| solo | 0 | 4 | 6 |
| poda | **5** | 4 | 1 |
| propagacao | 0 | 2 | 8 |
| floracao_meses | 0 | 4 | 6 |
| frutificacao_meses | 3 | 4 | 3 |
| frutifera | 4 | 0 | 6 |
| pets | **5** | 1 | 4 |
| abelhas | 1 | 5 | 4 |
| aves | 2 | 6 | 2 |
| borboletas | **9** | 1 | 0 |

## Fontes

- 73 fontes registradas (17 iniciais + 56 achadas pelos agentes em `fontes.d/`), 56 efetivamente citadas.
- Mais usadas: ASPCA e MSD (pets), Manual de Arborização de SP, Guia de mudas da Embrapa, ATLANTIC-FRUGIVORY.
- **Achado:** as fichas técnicas da Universidade da Flórida (UF/IFAS, série FPS) apareceram em 5 fichas e são as que mais falam de **cultivo de jardim** (rega, vaso, poda) — fontes florestais brasileiras quase nunca falam disso.
- A biblioteca local inicial cobriu pouco; quase tudo veio de busca na web (Embrapa avulsos, SciELO, prefeituras).

## O que o revisor pegou (valeu a pena)

- Citação que dizia "ruas estreitas/sob fiação" usada como "calçada" → removida (quaresmeira, ipê).
- Artigo sobre outra espécie de jabuticaba → removido; campo rebaixado.
- Frases do resumo sem fonte ("manutenção simples", "aguenta frio") → removidas.
- Foto que não mostrava a planta (mandacaru) → removida.
- Alertas de invasora/ameaçada/alergia que a extração não tinha registrado.

## Custo aproximado

- Extração: ~115–160 mil tokens e 5–10 min por espécie.
- Revisão: ~90–160 mil tokens e 2,5–7 min por ficha.
- Total do piloto: ~2,5 milhões de tokens; ~15 min de relógio rodando em paralelo.

## Recomendações para a etapa 2 (decisões do idealizador marcadas com ★)

1. ★ **Regra de "curada" por tipo de planta.** Exigir `rega` derruba árvores nativas (fontes florestais não falam de rega de jardim) e `porte_m` derruba trepadeiras. Opções: (a) manter a regra e buscar mais fontes de cultivo; (b) trepadeiras usam "comprimento/vigor" no lugar de porte; (c) árvores podem ser curadas sem `rega`, mostrando "árvore adulta normalmente dispensa rega; regar até pegar".
2. ★ **Regra de pets explícita.** Revisores divergiram: "não consta nas listas completas da ASPCA + MSD" vale como `sem_relatos`? (azulzinha/pitangueira/butiazeiro: sim; cipó: não). Proposta: vale, desde que as duas listas tenham sido consultadas por completo e citadas — e o site mostra "sem relatos de toxicidade nas fontes consultadas", nunca "seguro".
3. **Novo campo `alertas`** na ficha (invasora fora da área natural, ameaçada, alergia, espinhos, frutos que sujam) — hoje isso só existe em `revisao_notas`, mas é informação que o site deve mostrar.
4. **Borboletas:** quase sem dados (9/10). Esconder no site até haver fonte.
5. **Calçada:** só 4/10 com valor. Baixar mais manuais municipais de arborização (BH, Curitiba, Recife, Goiânia, Porto Alegre) para a biblioteca.
6. **Biblioteca base:** incluir as fichas UF/IFAS, Plantas para o Futuro (todas as regiões), Espécies Arbóreas Brasileiras vols. 1–5 (capítulos avulsos na Embrapa Alice) e o capítulo de cultivo do INSA.
7. **Catálogo:** indexar **sinônimos** e completar **nomes populares** (iNaturalist pt-BR + `nome_popular_principal` das fichas) — hoje "ipê-amarelo" e "Plinia cauliflora" não são achados na busca.
8. **Portaria MMA 148/2022:** nenhum agente conseguiu abrir o anexo. Baixar a lista oficial de ameaçadas uma vez e cruzar com o catálogo automaticamente.
9. **Consolidar `fontes.d/`** em `fontes.yaml` periodicamente e remover fontes não citadas (ex.: `altmann-2019-frutos-jabuticabeira`).

## Para o idealizador olhar por cima

Fichas com `DIVERGENTE:` nas notas: **pitangueira** (3), **azulzinha**, **ipê-amarelo**, **mandacaru**. Sugestão de amostra: pitangueira, mandacaru e quaresmeira.
