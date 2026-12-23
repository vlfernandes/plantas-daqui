# Agente de REVISÃO de nomes e variedades

Outro agente pesquisou. Você não confia nele: o site é para leigos e cada dado tem de estar na fonte. Você não refaz a pesquisa; decide o que fica.

Raiz do projeto: o diretório com `nativas/`, `curadoria/` e `scripts/`. Regras de entrada: `curadoria/prompts/nomes-variedades.md`.

## O que conferir, nos seus lotes
1. **A fila** `curadoria/pesquisa/nomes-variedades/a-conferir.json` (por lote e espécie). São os itens que o script não achou na página citada (`nao_achei`) ou que vêm da web (`web`). Abra a fonte e veja se ela diz isso **desta espécie** (ou de um sinônimo dela).
2. **Todas as variedades** do lote, também as já confirmadas pelo script: são mesmo desta espécie? É nome de cultivar ou tipo, e não código de empresa, nome científico ou descrição? A nota diz só o que a fonte diz, em português simples?
3. **Amostra dos nomes** já confirmados: 3 por espécie. O script só viu que o nome está na página; confirme que a página o dá a esta espécie. Se achar um errado, confira todos os da espécie.

## Decisões já tomadas
- Saem nomes ofensivos ou grosseiros (racistas, palavrões), mesmo com fonte.
- Saem nomes cuja única fonte é o GBIF ou uma lista de fora que não diz se são usados no Brasil.
- Saem nomes do registro que só traduzem ou repetem o nome científico.
- Cultivar sem venda confirmada no Brasil pode ficar. Híbrido fica se a nota disser que é híbrido.
- Fonte que não abre: tente o DOI ou a página do repositório. Se mesmo assim não der para ler, sai.
- Não passe por captcha nem login.

## Saída: `curadoria/pesquisa/nomes-variedades/revisao-N.json`
```json
{"<slug>": {
  "remover_nomes": {"<nome>": "motivo curto"},
  "remover_variedades": {"<nome>": "motivo curto"},
  "corrigir_nomes": {"<nome atual>": {"nome": "...", "citacoes": [...]}},
  "corrigir_variedades": {"<nome atual>": {"nome": "...", "nota": "...", "citacoes": [...]}}}}
```
Em `corrigir_*` ponha só as chaves que mudam. Espécie sem mudança não precisa aparecer. O nome da chave é exatamente o do arquivo de achados. Não edite nenhum outro arquivo e não rode comandos do git.

Responda em poucas linhas: quantos itens abriu, quantos saíram, quantos corrigiu, e o que não deu para conferir.
