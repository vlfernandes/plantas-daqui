# Pesquisa: árvore na calçada — porte, largura e fiação

Pesquisa de 20/12/2026 para confirmar as faixas provisórias de `nativas/ficha.py`
(`PORTE_PEQUENO_M = 5.0`, `PORTE_MEDIO_M = 10.0`; com fio → só pequeno; sem fio e
estreita → até médio; sem fio e larga → qualquer porte).

As fontes estão em `curadoria/fontes.d/pesquisa-calcada.yaml`, e o manual de SP é o `sp-arborizacao`
de `fontes.yaml`. Os PDFs e .txt ficam em `curadoria/biblioteca/<id>.*`. As espécies estão
em `calcada-especies.csv`.

**Como ler as páginas:** "p." é a página do PDF, ou seja, o marcador `=== página N ===` do .txt.
Quando a página impressa no documento é outra, ela aparece entre colchetes: SP impressa = PDF+2;
Cemig 2022 impressa = PDF+1; Cemig 2011 impressa = PDF−1; Curitiba PMAU impressa = PDF−2.

## 1. Manuais lidos

| id | o que é | serviu para |
|---|---|---|
| `sp-arborizacao` | Manual Técnico de Arborização Urbana, SVMA São Paulo | tudo, com lista de espécies |
| `curitiba-pmau-2026` | Plano Municipal de Arborização Urbana, Curitiba 2026 | tudo, com lista de espécies |
| `curitiba-caderno-encargos` | Caderno de Encargos MAAPV4, Curitiba 2025 | versão anterior das tabelas do PMAU |
| `rio-fpj-norma-plantio` + `-anexos` | Portaria FPJ "N" 003/2025, Rio (texto atualizado em 07/04/2026 + anexos) | tudo, com lista de espécies |
| `bh-dn-comam-69-2010` | DN COMAM 69/2010, Belo Horizonte | porte, largura, distâncias (sem lista de espécies) |
| `cemig-arborizacao-2011` | Manual de Arborização Cemig 2011 | fiação e distâncias |
| `cemig-arborizacao-2022` | Livro Cemig 2022 "Arborização Urbana" | porte, largura, fiação, alturas da rede, quadro comparativo de capitais |
| `poa-pdau` | Resolução COMAM 5/2006, Porto Alegre | distâncias |
| `pr-manual-pmau` | Manual para PMAU do Paraná (comitê com Copel), 2012 | fiação e largura |
| `cpfl-guia-arborizacao` | Guia CPFL "Arborização Urbana Viária" | porte, fiação, distâncias, espécies |
| `edp-guia-arborizacao` | Guia EDP 2024 | fiação (qualitativo), distâncias, espécies |
| `neoenergia-guia-arborizacao` | Guia Neoenergia | fiação (qualitativo) |

Indisponíveis em 20/12/2026, registrados com `status: indisponivel`:
- Recife (`recife-arborizacao`): o servidor não respondeu.
- Goiânia (`goiania-pdau`): HTTP 404.
- Novacap/Brasília (`novacap-normas-arvores`): o link devolve uma página HTML.

Não encontrei manual público de arborização da Light, da Enel nem da Copel. A Copel só aparece
como coautora do manual do Paraná. Para Belém, Natal e Campo Grande há apenas dados
**secundários**, compilados no livro da Cemig 2022 (Quadros 2–3, p. 213–216 [214–217]).
Esses números não foram conferidos nos manuais originais.

## 2. Tabela comparativa

### 2.1 Faixas de porte (altura adulta)

| fonte | pequeno | médio | grande | página |
|---|---|---|---|---|
| BH DN 69/2010 | até 5,0 m | 5,0–10,0 m | > 10,0 m | p. 1 (art. 2º) |
| Rio FPJ 003/2025 | até 5 m | > 5 até 10 m | > 10 m | p. 5 (art. 14); repetido no Anexo VII, anexos p. 10–11 |
| Curitiba PMAU 2026 | até 8 m | 8–12 m | > 12 m | p. 141 [139]; Tab. 30, p. 154 [152] |
| Curitiba Caderno 2025 | até 8 m | 8–12 m | > 12 m | p. 5 (Anexo 1) e p. 6 (Anexo 4) |
| Cemig 2022 (cap. Martini & Biondi, citando CUFR 2004) | < 8 m e DAP < 0,5 m | 8–12 m e DAP 0,5–1 m | > 12 m e DAP > 1 m | p. 120 [121] |
| CPFL | "pequeno e médio" juntos: até 8 m | (junto com o pequeno) | > 8 m | p. 17 |
| São Paulo | **não informa** limite numérico; o próprio livro Cemig 2022 registra que o manual de SP não tem "valor definido" (p. 213 [214]). Na prática, as espécies listadas como pequenas vão de 3 a 8 m | — | — | Anexo I, p. 66–68 [68–70] |
| Paraná (manual PMAU) | sob rede: "pequeno porte (altura total de até 6 m)" | não informa | não informa | p. 12 |
| Cemig 2011, POA, EDP, Neoenergia | não informa | não informa | não informa | — |
| Natal (secundário) | 5 m (o quadro imprime "> 5,00", provável erro de digitação) | 5–10 m | > 10 m | Cemig 2022 p. 213 [214] |
| Campo Grande (secundário) | > 4 a 6 m | > 6 a 12 m | > 10 a 12 m | Cemig 2022 p. 213 [214] |
| Belém (secundário) | > 3 a 6 m | > 6 a 12 m | > 12 a 24 m | Cemig 2022 p. 213 [214] |

### 2.2 Largura de calçada

| fonte | abaixo disso, nenhuma árvore | pequeno | médio | grande | página |
|---|---|---|---|---|---|
| São Paulo | < 1,90 m | sem largura por porte. A Tab. 01 liga a largura ao diâmetro máximo do tronco (DAP): 1,90–2,09 m → DAP ≤ 0,50 m; 2,10–2,39 → ≤ 0,70; 2,40–2,79 → ≤ 0,90; > 2,80 → ≤ 1,20 | ← | ← | p. 23–24 [25–26]; faixa livre de 1,20 m e faixa de serviço de 0,70 m, p. 22–23 |
| Rio (Quadro 1, golas) | < 1,90 m (largura sem o meio-fio) | 1,90 m (faixa livre de 1,20–1,49 m) | 2,10 m (faixa livre de 1,20–1,49 m) ou 2,40 m (faixa livre de 1,50 m) | 2,60 m (faixa livre de 1,50 m) | anexos p. 25; art. 17 §2º, p. 6 |
| Curitiba PMAU 2026, sem fiação | — | 1,8 m com recuo / 2,0 m sem recuo | 3,0 m | 5,0 m | Tab. 31, p. 154 [152] |
| Curitiba PMAU 2026, com fiação | — | 2,0 m com recuo / 2,5 m sem recuo | não admite | não admite | Tab. 31, p. 154 [152] |
| Curitiba Caderno 2025 (versão anterior, mais exigente) | — | sem fiação: 2,5 (com recuo) / 3,0 (sem recuo); com fiação: 3,0 / 3,5 | sem fiação: 4,0 / 5,0; com fiação: 5,0 / "0" | sem fiação: 6,0 / 6,0; com fiação: "0" | p. 5 (Anexo 3). O anexo não explica o "0"; li como "não admite" |
| Cemig 2022 | < 1,70 m; < 2 m sem recuo frontal "não é recomendável" | calçada < 3 m em rua > 7 m, sem recuo | < 3 m com recuo, ou > 3 m sem recuo | > 3 m com recuo | p. 147–148 [148–149] (Quadro 10, citando Miranda 1970) |
| BH DN 69/2010 | < 1,50 m | não informa | não informa | não informa | p. 2 (art. 7º) |
| Paraná | < 1,50 m ("não é recomendável") | não informa | não informa | não informa | p. 12 |
| Cemig 2011, POA, CPFL, EDP, Neoenergia | não informa | não informa | não informa | não informa | — |

### 2.3 Fiação aérea

| fonte | regra | página |
|---|---|---|
| São Paulo | rede convencional ou compacta não isolada → **G ou P**; rede ausente ou compacta isolada → G, M ou P. As grandes devem ser conduzidas por poda de formação para passar acima da rede; se houver dúvida, tratar a rede como "não isolada" | p. 25 [27] (Tab. 02) |
| Cemig 2022 | do lado da fiação, pequeno porte (é a opção "mais fácil"); grande sob rede é "possível" com poda desde o plantio; **médio nunca**. Alturas típicas: rede de baixa tensão 7,20 m, média tensão 8,20–9,40 m, telefone/TV 5,40 m | p. 150 [151]; Quadro 11, p. 148 [149] |
| Cemig 2011 | onde há rede, "priorizar espécies de menor porte" ou com condução da copa e crescimento lento; planejar com a concessionária | p. 44 [43] |
| Curitiba PMAU 2026 | com fiação, **só pequeno**; plantar fora do alinhamento dos postes; sob linha de transmissão de 69 kV, só pequeno (Caderno) | p. 154 [152]; Caderno p. 5 |
| Paraná | plantar do lado oposto à rede; sob a rede, pequeno porte de até 6 m, fora do alinhamento | p. 12 |
| CPFL | de preferência não plantar sob a rede; se plantar, "porte baixo, de até 3 metros". As espécies de até 8 m são indicadas para o **lado oposto** à rede | p. 13, p. 17 |
| Neoenergia | evitar plantar sob a rede; se não for possível, só pequeno porte; nada de palmeiras ou bambus sob a rede | p. 4, p. 6–7 |
| EDP | sob fiação, médio e grande ficam "condicionados" (sem número) | p. 34 |
| BH DN 69/2010 | consultar as orientações vigentes da SMMA (não define) | p. 2 (art. 7º §4º) |
| Rio | só manda considerar as "redes aéreas" na escolha (art. 12, III); **não informa** regra de porte | p. 5 |
| POA | só recomenda "cabos ecológicos" (art. 5º, IX); não informa porte | p. 3 |

### 2.4 Distância de esquina e de poste (metros)

| fonte | esquina | poste | página |
|---|---|---|---|
| São Paulo | 5 (P/M/G) | 2 / 3 / 3 (P/M/G); transformador 3 / 4 / 5 | p. 27 [29] (Tab. 03) |
| Rio | 5 (cruzamento do prolongamento dos meios-fios) | sem transformador 3 / 5 / 7; com transformador 3 / 7 / 10 | anexos p. 19 (Anexo VIII) |
| Curitiba | 6 | 4 (pequeno, poste com fiação; os outros portes não aparecem) | PMAU p. 155 [153] (Tab. 32); Caderno p. 5 |
| BH | 7 | 5 | p. 2 (art. 5º) |
| POA | 5 (da confluência do alinhamento predial) | 2 | p. 5 (art. 13) |
| Cemig 2011 | 2 | 4 | p. 55 [54] |
| Cemig 2022 | não informa | 4 (postes de iluminação) | p. 150 [151] |
| CPFL | 5 | 5 (iluminação pública) | p. 15 |
| EDP | 5 (esquinas e posteamento, pela leitura do quadro ilustrado; o alinhamento das linhas é ambíguo) | 5 | p. 22 |

## 3. Onde concordam e onde divergem

**Concordam**
- **Calçada mínima.** Todos que dão número partem de uma faixa livre de 1,20 m para o pedestre
  (NBR 9050). SP e Rio, as duas normas municipais mais detalhadas, chegam ao mesmo piso:
  **1,90 m** (1,20 de faixa livre + cerca de 0,70 de faixa de serviço). Cemig 2022 aceita
  1,70 m; BH e Paraná, 1,50 m. São mais antigos ou menos detalhados.
- **Fiação.** Pequeno porte sob a fiação é aceito por todos. Os manuais voltados ao público ou
  ao planejamento simples (Curitiba, Paraná, Neoenergia, CPFL, Cemig 2011) dizem "com fio → só
  pequeno".
- **Médio sob o fio.** SP e Cemig 2022 rejeitam explicitamente o **porte médio sob a rede**,
  porque a copa ficaria bem na altura dos fios.
- **Calçadas largas.** Quanto mais larga a calçada, maior o porte. Grande porte só em calçada
  bem mais larga que o mínimo (Rio ≥ 2,60 m; Cemig/Miranda > 3 m com recuo; Curitiba ≥ 5 m).

**Divergem**
- **Limite do "pequeno": 5 m ou 8 m.** BH e Rio (atos normativos) usam 5/10 m, e Natal também
  (secundário). Curitiba e o capítulo do livro Cemig 2022 usam 8/12 m, e a CPFL põe o corte
  em 8 m. As alturas de rede da Cemig 2022 (baixa tensão a 7,20 m) explicam por que o corte
  de 5 m é o mais seguro sob a fiação: uma árvore de 8 m alcança a rede de baixa tensão.
  O Paraná (6 m) e a CPFL (3 m sob a rede) são ainda mais restritivos.
- **Grande sob a fiação.** SP e Cemig 2022 permitem grande sob a rede se houver poda de
  condução desde a muda. Os demais não permitem. Para um site leigo, que não acompanha poda de
  formação, a regra "com fio → só pequeno" é a mais segura.
- **Largura para médio e grande.** Os números variam muito: médio a partir de 2,10–2,40 m
  (Rio) ou 3,0 m (Curitiba 2026); grande a partir de 2,60 m (Rio), > 3 m com recuo (Cemig) ou
  5,0 m (Curitiba). O próprio Curitiba afrouxou de 2025 (Caderno) para 2026 (PMAU).
- **Uma espécie, portes diferentes.** Exemplos: *Eugenia pyriformis* (uvaia) e *Eugenia
  uniflora* (pitanga) são "pequeno" no Rio e em Curitiba e "médio" em SP (6–12/13 m).
  *Handroanthus chrysotrichus* é pequeno em Curitiba e médio em SP. *Cordia superba* é pequeno
  no Rio e médio em SP e Curitiba. O porte da ficha deve vir da altura (`porte_m`), não do
  rótulo de um único manual.

## 4. Recomendação de constantes para o site

```python
PORTE_PEQUENO_M = 5.0       # BH DN 69/2010 art. 2º; Rio FPJ 003/2025 art. 14
PORTE_MEDIO_M = 10.0        # idem (médio = > 5 até 10 m; grande = > 10 m)
LARGURA_MINIMA_M = 1.90     # abaixo disso, nenhuma árvore: SP p. 23 [25]; Rio art. 17 §2º e Quadro 1
LARGURA_LARGA_M = 3.00      # "larga" = 3 m ou mais: Cemig 2022 Quadro 10 (> 3 m); Curitiba 2026 Tab. 31 (médio a partir de 3,0 m)
```

Justificativa e ressalvas:
1. **5 m e 10 m ficam.** São os únicos limites escritos em norma municipal (BH, Rio). O de 5 m
   mantém a árvore abaixo da rede de baixa tensão (7,20 m, Cemig 2022 p. 148 [149]). O corte
   de 8 m (Curitiba, Cemig 2022, CPFL) não tem essa folga.
2. **"Com fio → só pequeno" fica.** É a regra de Curitiba, Paraná, Neoenergia, CPFL e Cemig 2011.
   SP e Cemig 2022 só admitem outra coisa com poda de condução feita por técnico.
3. **"Estreita demais" = menos de 1,90 m** (SP, Rio). Sugiro perguntar isso ao usuário ou avisar
   que, abaixo de 1,90 m, nenhuma árvore é recomendada.
4. **"Larga" = 3,0 m ou mais.** Com 3 m, todos os manuais com tabela (Rio, Curitiba 2026,
   Cemig 2022) já admitem o médio. A única exceção é a Cemig sem recuo, que só aceita médio
   acima de 3 m. Rio e Cemig (com recuo) também admitem o grande nessa largura. **Ressalva:**
   Curitiba 2026 exige 5,0 m para o grande. Se quiserem o critério mais conservador, usem
   `LARGURA_LARGA_M = 5.0`.
5. **Atenção à lógica atual** (`passa_calcada`, "sem fio e estreita → até médio"). Entre 1,90 e
   3 m, só o pequeno é aceito por todos os manuais. O Rio admite médio a partir de 2,10/2,40 m,
   mas Curitiba (< 3 m) e Cemig 2022 (< 3 m sem recuo) não. O mais fiel às fontes seria
   "estreita (1,90–2,99 m) → só pequeno; larga (≥ 3 m) sem fio → até médio, ou grande se ≥ 5 m".
   Isso muda o código, não só as constantes; fica para decisão.
