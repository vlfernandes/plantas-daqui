# Conferir as fichas com os manuais de arborização

Os manuais das prefeituras são a base do que o site diz sobre calçada, fiação, porte e raiz. Esta tarefa compara cada manual, planta por planta, com o que está publicado. Leia antes `curadoria/prompts/completar.md` (regras de prova e formato da saída) e `curadoria/prompts/raizes.md`.

## O que comparar
1. **Tabelas de espécies.** Para cada espécie da lista do manual que tenha ficha em `curadoria/fichas/` (compare o nome científico e os sinônimos do catálogo, nunca só o nome popular): porte, indicação para calçada, uso sob fiação, flor, fruto, raiz e alertas.
2. **Listas de espécies inadequadas.** Planta nativa nossa que o manual veta merece atenção primeiro.
3. **Regras gerais.** Largura mínima da calçada, porte por largura, fiação (com a diferença entre rede convencional, compacta e isolada), distâncias, cova, poda. Compare com `site/src/lib/sobre.ts`, `site/src/lib/calcada.ts`, `site/src/lib/arvoreCalcada.ts` e `nativas/ficha.py`.

## Como decidir
- Edição: diga qual você leu (ano, edição, URL). Há edição mais nova? Ela vale; diga o que mudou.
- Manual que só confirma o que a ficha diz: proponha a citação nova apenas se o dado hoje tem `uma_fonte`.
- Manual que discorda: não troque pelo mais permissivo. Registre as duas fontes, use o valor mais cauteloso e escreva DIVERGENTE na `nota`. Manual de outra região não derruba sozinho o que vale na região da planta.
- Manuais copiam listas uns dos outros: lista igual conta como uma fonte só.
- Espécie da lista sem ficha nossa, nativa do Brasil: só anote em `sem_ficha`.

## Saída
Não edite fichas nem código. `curadoria/completar/<lote>.json` no formato de `completar.md`, mais:
- `regras`: `[{"assunto", "manual_diz", "site_diz", "onde_no_site", "local", "proposta"}]`
- `edicoes`: `[{"fonte_id", "edicao_usada", "edicao_nova", "url", "o_que_mudou"}]`
- `sem_ficha`: nomes científicos
Fontes novas em `curadoria/completar/<lote>-fontes.yaml`. No fim, rode o `--conferir` de `scripts/aplicar_completar.py`.
