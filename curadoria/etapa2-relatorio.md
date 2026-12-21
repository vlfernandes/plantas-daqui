# Etapa 2 — Curadoria em escala: relatório (21/12/2026)

## Resultado

**191 fichas válidas · 172 curadas · 19 não curadas** (meta: ~200 fichas, ≥150 curadas, ≥20 curadas por bioma — **batida**).

| Bioma | Curadas | Meta |
|---|---|---|
| Mata Atlântica | 130 | 50 |
| Cerrado | 120 | 45 |
| Caatinga | 85 | 30 |
| Amazônia | 78 | 30 |
| Pampa | 58 | 20 |
| Pantanal | 44 | 20 |

Uma espécie conta em todos os biomas em que é nativa (Flora e Funga do Brasil).

Curadas por tipo: 84 árvores, 30 arbustos, 24 ervas, 17 palmeiras, 10 trepadeiras, 7 cactos/suculentas.

**Não curadas (19)** — falta fonte confiável para um campo obrigatório:
- sem `luz`: barriguda, cambará-roxo, cambuí, canjiqueira, guabiju, jalapa-do-campo, mandacaru, mofumbo, moleque-duro, pitaia-do-cerrado, tarumã, tucumã, umbu-cajá
- sem `rega` (cacto/erva): coroa-de-frade, quipá, melosa-vermelha (ruelia), pingo-de-sangue, verbena-vermelha
- sem foto licenciada: umbu-cajá, unha-de-vaca

## Qualidade dos dados

| campo | sem dados | confirmado (≥2 fontes independentes) |
|---|---|---|
| luz | 7% | 59% |
| porte | 5% | 59% |
| rega | 59% | 21% |
| pets | 23% | 74% |
| abelhas | 28% | 36% |
| aves | 47% | 25% |
| calçada | 64% | — |
| borboletas | 81% | — |

- **Pets:** 134 "sem relatos", 7 "tóxica", 50 "sem dados". Muitos "sem dados" são de propósito: gênero com planta tóxica conhecida (ex.: *Theobroma*, *Anacardium*, *Erythrina*) ou fonte relatando intoxicação de gado.
- **Alertas:** 42 espinhos, 31 invasora em outro país, 2 invasora em outro bioma do Brasil (açaí na Mata Atlântica, sabiá fora do Nordeste), 13 ameaçadas (12 citam a Portaria MMA 1.783/2026; butiazeiro e cacto-bola vêm de lista estadual/estudo), 11 frutos que sujam, 4 alergia, 2 raiz agressiva, 134 "outro" (ex.: néctar da sibipiruna mata abelhas; castanha crua do caju; madeira que quebra com vento).
- **Divergências:** 170 fichas têm ao menos um `DIVERGENTE:` nas notas — quase sempre porte (natureza × cultivo) e meses de floração por região. A ficha guarda o valor mais cauteloso e explica.

## Filtros do site com as curadas

| filtro | plantas |
|---|---|
| seguro p/ pets (sem relatos) | 119 |
| atrai abelhas | 129 |
| atrai aves | 92 |
| frutífera | 87 |
| vaso | 42 |
| calçada com fio (≥1,90 m) | 1 (mororó) |
| calçada sem fio, até 3 m | 4 |
| calçada sem fio, 3–5 m | 17 |
| calçada sem fio, ≥5 m | 41 |

**Atenção — calçada:** com a regra dos manuais (com fio → só árvore ≤ 5 m), quase nada aparece para a calçada típica brasileira. Motivos: poucas árvores pequenas nativas têm fonte de arborização urbana indicando calçada, e várias pistas apontavam para a lista de **áreas internas** do manual de SP (os revisores pegaram e corrigiram). Para a etapa 3 vale curar de propósito mais arvoretas e arbustos indicados para calçada (lista em `curadoria/pesquisa/calcada-especies.csv`).

## Regras novas decididas nesta etapa

1. "Curada" por tipo de planta (design 5.4.1) e pets com ASPCA **e** MSD (decisões do idealizador).
2. Calçada pela largura em metros + fiação, confirmada em 12 manuais (design 5.4.2); campo `sob_fiacao` para quando a fonte veta a rede elétrica.
3. Porte = altura **em cultivo**: manual de arborização urbana tem prioridade sobre altura na natureza; entre manuais, o maior valor.
4. "Confirmado" exige fontes independentes: capítulos do mesmo livro ou do mesmo grupo de pesquisa contam como uma.
5. Pets: gênero com planta tóxica conhecida → "sem dados", não "sem relatos".
6. Fotos podem vir de sinônimo da mesma espécie (o iNaturalist usa taxonomia própria) — a função já tenta sozinha.

## Revisão final (revisor independente) — corrigido

- Goiabeira-serrana e outras 17 fichas ganharam `sob_fiacao: false` quando o manual citado as põe "do lado oposto à rede" (cruzamento com `calcada-especies.csv`, incluindo sinônimos).
- Regra de gênero dos pets aplicada por igual: maracujá-do-mato, escova-de-macaco, canjiqueira, licuri, catolé e gueroba → "sem dados".
- Porte por faixa de manual: usa o limite superior da faixa **segundo o próprio manual** (Curitiba pequeno = 8 m), não 5 m fixo; cássia-do-nordeste 5 → 8 m.
- Alerta novo `invasora_no_brasil`, separado de invasora em outro país.
- Busca: nome aceito exato e espécies com ficha vêm antes de sinônimos e homônimos; sinônimos sujos da Flora ignorados.

Deixado para depois (menor): 10 campos "confirmado" apoiados em dois volumes da série Plantas para o Futuro (mesma coordenação); `montar_selecao.py` quebra se uma ficha tiver id fora do catálogo; mororó é a única planta para calçada com fio e o "apta" dela vem de Espécies Arbóreas (Embrapa), não de manual municipal.

## Pendências

- **Conferir por um humano:** 3 fotos do bacurizeiro vêm de observação do iNaturalist ainda não verificada pela comunidade; a lista de ameaçadas veio de cópia integral do DOU (o site oficial bloqueia download automático) — conferir ~10 linhas no DOU.
- **Embrapa fora do ar em 21/12:** várias citações foram lidas em cópias já baixadas ou retiradas; reconferir quando voltar (estão nas `revisao_notas`).
- **Lacunas da Flora do Brasil:** espécies importantes sem bioma ou sem o bioma certo (juazeiro, pata-de-vaca, buriti/acuri no Pantanal, araçá no Pampa). Precisa de um mecanismo "bioma confirmado por fonte" na ficha.
- **Busca:** nomes populares comuns ("goiabinha", "cambuí", "pau-de-tucano") também nomeiam outras espécies; a busca do site deve priorizar as curadas.
- **Munguba:** possível registro de invasora no Brasil (base CABI, que bloqueou acesso) — conferir antes de publicar.
- **Vendedores/afiliados:** etapa 2b.

## Custo aproximado

~18 lotes × (10 extrações + 10 revisões + coordenador) ≈ 50–60 milhões de tokens; seleção e pesquisas ≈ 2 milhões. O limite de uso de 5 h interrompeu os lotes 4 vezes; os coordenadores retomaram sem refazer fichas completas.
