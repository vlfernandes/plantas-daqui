# Nomes populares e variedades, em lote

As regras estão em `REGRAS.md`, na parte de nomes e variedades. Aqui, o formato que os scripts esperam.

**Entrada:** `curadoria/pesquisa/nomes-variedades/lote-NN.json`, com o que a ficha já tem por espécie.

**Pesquisa:** `lote-NN-achados.json`
```json
{"especies": {"<slug>": {
   "nomes": [{"nome": "...", "citacoes": [{"fonte_id": "...", "local": "p. 123"}], "obs": "opcional"}],
   "variedades": [{"nome": "...", "nota": "...", "citacoes": [{"fonte_id": "...", "local": "p. 4"}]}],
   "sem_variedades": "onde procurei, se não achei"}},
 "fontes_novas": [{"id": "...", "titulo": "...", "autor": "...", "ano": 2020, "url": "https://...", "licenca": "...", "lida_em": "AAAA-MM-DD"}]}
```
Toda espécie do lote aparece. Grafia de hoje, em minúsculas, com hífens; cultivar com a grafia da fonte. Não repita nome já existente mudando só acento, hífen ou plural.

**Revisão, por outra pessoa:** abra os itens de `a-conferir.json`, todas as variedades e 3 nomes por espécie, e grave `revisao-N.json`:
```json
{"<slug>": {"remover_nomes": {"<nome>": "motivo"}, "remover_variedades": {"<nome>": "motivo"},
  "corrigir_nomes": {"<nome atual>": {"nome": "...", "citacoes": []}},
  "corrigir_variedades": {"<nome atual>": {"nome": "...", "nota": "...", "citacoes": []}}}}
```
Valem os limites de `pesquisa.md`.
