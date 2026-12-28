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
