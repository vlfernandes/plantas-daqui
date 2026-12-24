# Revisão independente das fichas da rodada 7

Leia inteiros e siga `curadoria/prompts/revisao-rodada5.md`, `curadoria/prompts/revisao-rodada6.md` (e os arquivos que mandam ler) e `curadoria/prompts/fichas-rodada7.md`, que traz as regras já decididas. Suas fichas são as espécies de `curadoria/selecao7/<lote>.yaml` já escritas em `curadoria/fichas/`; espécie barrada por quem escreveu fica de fora.

Além do que as rodadas anteriores pedem:
- **Meses por etiqueta contados por programa** não bastam: abra uma amostra das etiquetas de cada mês e veja se falam em flor ou fruto. Mês sem 2 coletores conferidos sai.
- **Ameaça**: só a lista nacional (`curadoria/pesquisa/ameacadas.csv`) marca a planta como ameaçada. Avaliação de artigo fica na nota.
- **Bichos vistos em outro país**: aceito para a mesma espécie, com o lugar dito na citação.
- **Fotos**: confira licença, grau de pesquisa e espécie pelo GBIF e olhe cada imagem. Foto não confirmada sai.
- **Nome**: confira a origem em `curadoria/nomes-coletados.json`; só iNaturalist não serve.
- As fichas ainda não foram publicadas: se trocar o nome principal, renomeie ficha e fontes.

Temporários em `<pasta temporária da sessão>/r7-rev-<lote>/`. Sem git, sem outros agentes. Resposta final curta: o que mudou, quais ficaram completas, o que não deu para conferir, o que só o dono pode decidir.

## Meses por etiqueta de herbário (regra de 24/12/2026)

- Não conte campo em branco de formulário ("Cor da flor: . Fruto: .") nem negativa ("sem flor", "estéril").
- Duplicata do mesmo coletor no mesmo dia vale uma etiqueta só.
- Um mês só entra com 2 coletores ou mais e pelo menos um quarto das etiquetas do mês mais forte.
- Some os meses que uma publicação brasileira dá para a espécie.
- Se a conta der "o ano todo", confira de novo antes de gravar.
