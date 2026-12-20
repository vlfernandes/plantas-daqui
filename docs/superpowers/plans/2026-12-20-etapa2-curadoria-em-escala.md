# Etapa 2 — Curadoria em escala — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (execução inline escolhida pelo idealizador). Passos em checkbox.

**Goal:** ~200 fichas válidas (≥150 curadas), com ≥20 espécies curadas por bioma, catálogo com busca por sinônimo e nome popular, alertas de risco e faixas de calçada confirmadas nos manuais.

**Architecture:** mesmo ciclo da etapa 1 (agente de extração → agente revisor independente → `validar_fichas`), agora em lotes paralelos a partir de uma lista de espécies escolhida por agentes de pesquisa por bioma. Código novo é pequeno e feito com TDD; pesquisa e curadoria rodam em agentes.

**Tech Stack:** Python 3.12, pydantic v2, SQLite, pytest; agentes Claude para pesquisa/curadoria.

**Spec:** `docs/2026-12-20-plantas-nativas-design.md` (seções 5.2, 5.4.1, 5.4.2, 5.5). Plano anterior: `docs/superpowers/plans/2026-12-20-etapa1-base-e-piloto.md`. Recomendações: `curadoria/piloto-relatorio.md`.

**Fora desta etapa (vira etapa 2b):** vendedores/links de afiliado. A etapa 3 continua sendo o site.

## Global Constraints

- Todas as regras de Global Constraints da etapa 1 continuam valendo, exceto a regra de "curada", substituída por `OBRIGATORIOS_POR_TIPO` (design 5.4.1).
- `sem_relatos` (pets) exige `aspca-plantas` **e** `msd-vet-plantas` citadas.
- Calçada: `passa_calcada(ficha, tem_fio, larga)`; faixas só mudam com fonte de manual municipal citada no código e no design.
- Meta de distribuição (espécies curadas cujo bioma inclui): Mata Atlântica ≥50, Cerrado ≥45, Amazônia ≥30, Caatinga ≥30, Pampa ≥20, Pantanal ≥20 (uma espécie conta em todos os biomas em que é nativa).
- Só espécies do catálogo (`data/catalogo.sqlite`), nome aceito; nada de invasora/exótica.
- Fontes novas de cada agente em `curadoria/fontes.d/<agente>.yaml`; nunca editar `fontes.yaml` em paralelo.
- Textos com palavras próprias; nunca copiar frases ou compilações (Lei 9.610/98).

## Review Focus

1. Busca por sinônimo devolve a espécie aceita, nunca o sinônimo como espécie nova.
2. Nome popular vindo de ficha não duplica entradas nem quebra o ranking de palavra inteira.
3. `%`/`_` na busca são literais.
4. Ficha com chave desconhecida (erro de digitação) é rejeitada; meses fora de 1–12 rejeitados.
5. Citação a fonte `indisponivel` aparece como aviso no validador (não erro).

---

### Task 1: Ficha mais rígida + alertas
- `Ficha` e `Campo` com `extra="forbid"`; meses `1..12`; `porte_m` 0 < p ≤ 80.
- Campo `alertas: Campo[list[Alerta]]` (padrão `sem_dados`); `Alerta(tipo: Literal["invasora_fora_da_area", "ameacada", "alergia", "espinhos", "frutos_sujam", "raiz_agressiva", "outro"], texto: str)`.
- `validar_ficha` devolve também `aviso: fonte indisponível citada: X` (o script imprime aviso, não falha).
- Testes em `tests/test_ficha.py`, `tests/test_validar_fichas.py`. Commit.

### Task 2: Busca por sinônimo e nome popular
- `flora.py`: `load_synonyms(dwca_dir) -> dict[int, list[str]]` (SINONIMO de espécie → `acceptedNameUsageID` aceito).
- `catalogo.py`: `construir_catalogo(..., sinonimos=None, nomes_extra=None)` indexa sinônimos e nomes extras em `nome_busca`; `buscar_por_nome` escapa `%`/`_` (`ESCAPE '\'`).
- `scripts/construir_catalogo.py` passa sinônimos e `nome_popular_principal` de `curadoria/fichas/*.json`.
- Testes: fixture com sinônimo; "Plinia cauliflora" acha 37142; "ipe amarelo" acha o ipê via ficha; `%` não devolve tudo. Commit + rebuild.

### Task 3: Pesquisa (agentes em paralelo, em segundo plano)
- **3a Calçada:** manuais municipais (SP, BH, Curitiba, Recife, Goiânia, Porto Alegre…): faixas de porte, largura mínima de calçada por porte, regra com fiação. Saída `curadoria/pesquisa/calcada.md` + fontes. Depois: atualizar `PORTE_PEQUENO_M`/`PORTE_MEDIO_M` (+ `larga` definida) e design 5.4.2 se a fonte mandar.
- **3b Biblioteca + ameaçadas:** baixar fontes-base (Plantas para o Futuro, Espécies Arbóreas Brasileiras, fichas UF/IFAS, INSA, manuais de arborização) e a lista oficial de ameaçadas (Portaria MMA 148/2022) em formato tabular → `curadoria/pesquisa/ameacadas.csv` (nome, categoria).
- **3c Seleção por bioma (6 agentes):** cada um propõe ~40 candidatas do seu bioma em `curadoria/selecao/<bioma>.yaml` (id do catálogo, nome, tipo, por que serve para jardim/calçada/fauna, fontes), priorizando espécies cultivadas, com muda à venda e valor para abelhas/aves, variedade de tipos (árvore, arbusto, erva, trepadeira…).

### Task 4: Lista final
- `scripts/montar_selecao.py`: junta os YAML, deduplica por id, confere no catálogo (aceita, nativa, bioma), remove as 10 do piloto, corta para ~190 cumprindo a meta de distribuição → `curadoria/selecao/final.yaml`. Teste da regra de corte. Commit.

### Task 5: Prompts
- Atualizar `prompts/extracao.md` e `revisao.md`: `alertas`, ameaçadas via `ameacadas.csv`, biblioteca nova. Commit.

### Task 6: Curadoria em lotes
- Lotes de ~10: extração em paralelo → revisão em paralelo → `validar_fichas` → commit por lote (`feat: lote N de fichas`).
- Re-revisar as 10 do piloto (pets, tipo, alertas, suporte do cipó).

### Task 7: Fechamento
- Consolidar `fontes.d/` em `fontes.yaml`, remover fontes não citadas, rebuild do catálogo com nomes populares, `curadoria/etapa2-relatorio.md` (cobertura por bioma, curadas, sem_dados por campo, divergentes, custo), revisão final do branch.
