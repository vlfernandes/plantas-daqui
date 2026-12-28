# Fichas novas, rodada 8

Leia inteiro e siga `curadoria/prompts/fichas-rodada7.md` (e os arquivos que ele manda ler). Sua lista é `curadoria/selecao8/<lote>.yaml`. A biblioteca em texto está em `../plantas-daqui/curadoria/biblioteca/*.txt`; o Python é `PYTHONPATH=. ../plantas-daqui/.venv/bin/python`. O que está abaixo vale por cima.

- **Nome**: `buscas`, quando existe, é o nome que as pessoas digitam. Se uma fonte brasileira o liga a esta espécie, ele entra em `nomes_populares` com a citação; se a fonte o dá a outra, não entra. A busca em si não é fonte.
- **Pets e alertas têm de combinar**: se um alerta cita risco para cães ou gatos na espécie ou no gênero, a nota de `pets` diz o mesmo e o valor nunca é `sem_relatos`. Tóxica para gado, e não para cão e gato, fica dita assim.
- **Porte**: se a fonte só dá a altura máxima na mata, `sem_dados`, com a altura na nota.
- **Luz**: "tolera sombra" sozinho sustenta que aceita meia-sombra, não que dispensa sol.
- **Aves**: diga na lista se a ave come o fruto ou só visita a flor, quando a fonte diz.
- **Meses de flor e fruto**: registre a união dos meses das fontes brasileiras, com nota quando divergem.
- **Rega**: se a fonte diz quando regar (terra seca ao toque, vezes por semana), ponha isso no `local` da citação.

Temporários em `pasta temporária da sessão`. Sem git, sem outros agentes. No fim, rode o validador.

## Regras acertadas depois dos primeiros lotes da rodada 8

- Cada alerta leva `para`: "pessoas" (faz mal a quem toca ou come), "pets" (cães, gatos ou criação), "remedio" (só a quem toma como chá ou remédio); lista vazia quando não é toxicidade.
- `pets.valor` aceita "nao_toxica" quando uma lista traz a espécie entre as não tóxicas; `confirmado` com 2 listas.
- `rega_quando` (opcional): frase de até 110 caracteres que diz quando regar, só se a fonte disser. Nada de estação do ano vinda de fonte de fora do Brasil, nem de água parada na planta.
- Meses de flor e fruto são a união das fontes brasileiras citadas, com todos os meses escritos no `local`.
- Luz por etiqueta de herbário: só com 3 coletores ou mais que descrevam a luz do lugar da planta, e com isso dito na citação. Sem luz, a ficha não sai: diga na resposta em vez de completar.
- **Porte:** altura dita para a espécie vale mais que o teto da classe do manual ("pequeno, até 6 m"). Entre alturas ditas para a espécie em cultivo ou em manual, fica a maior. Só com a classe, use o teto dela.
- **Joinville:** o Anexo I ("Espécies para calçada x local") indica para calçada, com coluna de rede elétrica, e vale como indicação. O "potencial" do Anexo II só diz que a espécie ainda é pouco usada na cidade. É diferente do grupo "potencial" de São Paulo, que são espécies a testar.
