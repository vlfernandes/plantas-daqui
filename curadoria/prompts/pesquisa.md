# Pesquisa: ficha nova ou campos que faltam

Leia `REGRAS.md` (na raiz) inteiro. Ele diz o que vale como fonte e o que cada campo aceita; aqui está só o jeito de trabalhar. O formato dos campos é o modelo `Ficha` de `nativas/ficha.py`.

## Onde procurar, nesta ordem
1. A própria ficha, se existir: `revisao_notas` conta o que já foi tentado e por que um valor saiu.
2. A biblioteca em texto (`curadoria/biblioteca/*.txt` na pasta principal do projeto; página marcada por `=== página N ===`). `curadoria/pesquisa/biblioteca.md` diz o que há nela. Procure pelo nome científico, pelos sinônimos da Flora e, para raiz, por `radic`, `sapopem` e `tabular`. As linhas quebram: leia a página toda.
3. Listas prontas: `curadoria/pesquisa/calcada-especies.csv`, `ameacadas.csv` e `data/raw/rnc.csv` (cultivares registradas).
4. Web, por espécie e pelo conjunto do que falta, não campo a campo. Pare depois de umas 8 buscas sem novidade.

Prioridade: o que impede a ficha de aparecer; depois rega, pets, calçada e o resto.

## Ficha nova
Grave `curadoria/fichas/<slug>.json` e as fontes novas em `curadoria/fontes.d/<slug>.yaml` (com `lida_em`, o dia de hoje). O id e o nome vêm do catálogo (`nativas.catalogo.get_especie`). Fotos: `nativas.fotos.fotos_licenciadas`, e olhe cada uma. `revisao_notas`: `extração inicial — aguardando revisão`. Rode `scripts/validar_fichas.py` até dar `ok`.

## Completar fichas que já existem
Não edite a ficha. Escreva `curadoria/completar/<lote>.json` e as fontes novas em `<lote>-fontes.yaml` (com `lida_em`):

```json
{"propostas": [{"slug": "…", "campo": "rega", "valor": "media", "citacoes": [{"fonte_id": "…", "local": "p. 12: …"}],
   "confianca": "uma_fonte", "trecho": "o que a fonte diz, em até 25 palavras", "nota": "dúvida, se houver"}],
 "nao_achado": [{"slug": "…", "campos": ["poda"], "onde": "em poucas palavras"}],
 "erros_vistos": [{"slug": "…", "campo": "…", "problema": "…", "fonte": "…", "valor": "…", "citacoes": [], "confianca": "…"}]}
```

- `campo`: um campo da ficha, com o valor final completo; `alerta_novo`, com `{"tipo","texto","para"}`; `foto`, no formato da ficha.
- `erros_vistos`: valor publicado que a fonte contradiz, já com o valor, as citações e a confiança como deveriam ficar.
- Etiquetas de herbário: uma fonte por planta, `gbif-etiquetas-<genero-epiteto>`, com a URL da busca no GBIF; acervos, números, coletores e meses vão no `local`.
- Grave a cada 4 ou 5 plantas. No fim, `scripts/aplicar_completar.py --conferir <lote>` tem de passar.

## Limites
Sem git, sem outros agentes, sem baixar programas. Temporários só na pasta indicada. Id de fonte novo começa pelo assunto.

Resposta final em até 8 linhas: o que entrou, o que falta, dúvidas para o revisor em forma de pergunta. Se uma regra pareceu errada ou incompleta, diga; não a escreva em arquivo nenhum.
