# Rodada 4: escrever fichas (cada agente faz várias espécies)

Raiz de trabalho: `/Users/vitor/Documents/repos/github.com/vlfernandes/plantas-daqui-fotos`. Rode tudo a partir dela.
Python: `PYTHONPATH=. /Users/vitor/Documents/repos/github.com/vlfernandes/plantas-daqui/.venv/bin/python` (vale onde os outros textos dizem `.venv/bin/python`).
Biblioteca, só leitura: `/Users/vitor/Documents/repos/github.com/vlfernandes/plantas-daqui/curadoria/biblioteca/*.txt`.

Leia `curadoria/prompts/extracao.md` inteiro e siga à risca para cada espécie da sua mensagem. As pistas estão em `curadoria/selecao4/*.yaml` (procure pelo id): servem para achar fontes, não são dados confirmados. Você mesmo escreve as fichas, uma de cada vez, até o fim; não crie outros agentes.

## Além do que está em `extracao.md`
- **Outros nomes populares** (`nomes_populares`): `[{"nome": "...", "citacoes": [...]}]`, só nomes usados no Brasil e com fonte. Regras em `curadoria/prompts/nomes-variedades.md`. Não repita os que a Flora já dá. Nomes ofensivos ficam de fora (`curadoria/nomes-ofensivos.json`).
- **Variedades**: procure sempre, inclusive em `data/raw/rnc.csv` (registro oficial, `fonte_id` `mapa-rnc-2026`, já cadastrado). No máximo 12, as mais conhecidas. Nada de código de empresa.
- **Fonte sobre outra espécie não serve**, mesmo que o nome popular seja igual. Quando o nome científico mudou, confira o sinônimo na Flora (`data/raw/flora`).
- **Planta que se come ou usa como remédio**: se alguma parte for tóxica crua, ou se houver parecida tóxica, isso vira alerta (`tipo` `outro`) com fonte. O site não dá receita nem indicação de tratamento.
- **Pets**: ausente das listas ASPCA e MSD, mas com qualquer fonte apontando toxicidade na espécie ou no gênero → `sem_dados`.
- **Fotos**: só de observação com grau de pesquisa do iNaturalist, pelo comando de `extracao.md`.
- Se o `slug` já existir em `curadoria/fichas/`, use outro nome claro. Não edite fichas que já existiam.
- Fontes novas em `curadoria/fontes.d/<slug>.yaml`.
- Não passe por captcha nem login. Nada de dados pessoais do dono do projeto em pedidos à web.
- Não rode comandos do git.

## Resposta final (curta)
Por espécie: slug, se ficou curada, quantos campos `sem_dados`, dúvidas. Diga o que não conseguiu conferir.
