# Resgate das fichas incompletas

Raiz: `/Users/vitor/Documents/repos/github.com/vlfernandes/plantas-daqui-fotos`. Leia inteiros `curadoria/prompts/extracao.md`, `curadoria/prompts/fichas-rodada4.md` e `curadoria/prompts/revisao.md`.

As fichas do seu lote existem, mas o site não as mostra completas porque falta um campo obrigatório ou foto. O que é obrigatório: pelo menos uma foto e, para árvore, arbusto e palmeira, `luz` e `porte_m`; para trepadeira, `luz` e `suporte`; para erva e cacto, `luz` e `rega`.

Para cada uma, veja o que falta e leia `revisao_notas`, que diz o que já foi tentado. Procure de novo, em fontes que ainda não foram usadas: livros da Embrapa e do MMA na biblioteca, teses e artigos (SciELO, repositórios de universidades), jardins botânicos, extensão rural, órgãos ambientais, floras com hábito e altura, e, para foto, iNaturalist com grau de pesquisa e licença cc0, cc-by ou cc-by-sa.

- A fonte tem de nomear a espécie, ou um sinônimo que a Flora leva a ela. Gênero, planta parecida, dedução e loja não valem. **Não achar é um resultado bom**: a ficha fica como está. Preencher sem fonte é o pior erro.
- Achou: preencha com citação e página. Aproveite para conferir `pets` e `alertas` pelos itens 1 e 2 de `curadoria/prompts/auditoria-risco.md`.
- Olhe cada foto nova antes de usar.
- Edite só as suas fichas; fonte nova em `curadoria/fontes.d/<slug>-resgate.yaml`. Sem git, sem outros agentes, sem captcha nem login. Temporários só na pasta indicada. No fim, rode o validador.

## Resposta final (curta)
Quais ficaram curadas, com o campo e a fonte que resolveu; quais não, e o que falta.

## Etiqueta de herbário (GBIF) como fonte de `luz`
- Vale só se pelo menos duas coletas, de coletores diferentes, classificam a planta com uma palavra de luz: heliófila, heliófita, umbrófila, ciófila, semi-heliófila, "a pleno sol". O nome tem de ser o da espécie ou de sinônimo dela na Flora. `confianca` fica em `uma_fonte`, mesmo com várias etiquetas.
- Não vale: descrição do lugar ("campo aberto", "beira de estrada", "mata"), etiqueta única, duas do mesmo coletor. Se as etiquetas se contradizem, anote; se não dá para conciliar, `sem_dados`.
- Etiqueta nunca serve para `rega`, `solo` ou `suporte`.
- Cite o acervo e o número, e escreva que é habitat, não recomendação de cultivo.
