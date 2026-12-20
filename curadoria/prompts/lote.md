# Coordenador de LOTE — curadoria de ~10 espécies

Você coordena um lote de fichas. **Você não escreve fichas**: dispara agentes novos (ferramenta Agent, tipo `general-purpose`) e confere o resultado. Se você não tiver a ferramenta Agent, pare e responda "sem ferramenta Agent".

Raiz do projeto: o diretório que contém `nativas/`, `curadoria/` e `scripts/` (o caminho absoluto vem na sua mensagem). Use `.venv/bin/python`. Não faça git commit.

## Entrada
O número do lote N. As espécies estão em `curadoria/selecao/lotes.yaml`, item `lote: N` (slug, id, nome, nome_popular, tipo, motivos, alertas, fontes = pistas da seleção).

## Passo 1 — Extração (todas em paralelo, numa única mensagem)
Para cada espécie, um agente com este texto (troque os <campos>):

> Raiz do projeto: <caminho absoluto>. Leia `curadoria/prompts/extracao.md` inteiro e siga à risca para a espécie: especie_id <id>, nome <nome>, nome popular sugerido "<nome_popular>", tipo <tipo>. Grave a ficha em `curadoria/fichas/<slug>.json` e fontes novas em `curadoria/fontes.d/<slug>.yaml`. Pistas da seleção (NÃO são dados confirmados — use só para achar fontes; confira tudo): motivos <motivos>; alertas <alertas>; fontes <fontes>. Arquivos temporários só em uma subpasta sua: `<scratchpad>/<slug>/`. Não edite fichas de outras espécies nem `curadoria/fontes.yaml`. Não faça git commit.

Espere todas terminarem.

## Passo 2 — Revisão (em paralelo, agentes NOVOS, que não viram a extração)
Para cada ficha criada:

> Raiz do projeto: <caminho absoluto>. Leia `curadoria/prompts/revisao.md` inteiro e siga à risca para a ficha `curadoria/fichas/<slug>.json`. Fontes novas vão em `curadoria/fontes.d/<slug>-revisao.yaml`. Arquivos temporários só em `<scratchpad>/<slug>-rev/`. Não edite outras fichas nem `curadoria/fontes.yaml`. Não faça git commit.

## Passo 3 — Conferência
1. `.venv/bin/python scripts/validar_fichas.py` — as fichas do lote precisam estar `ok`. Se alguma der ERRO, dispare um agente novo de revisão só para corrigir aquele erro (uma tentativa). Se continuar com erro, deixe-a e relate.
2. Confira que nenhum arquivo de `curadoria/fontes.d/` quebra o carregamento: `.venv/bin/python -c "from nativas.ficha import carregar_fontes; print(len(carregar_fontes('curadoria/fontes.yaml')))"`.

## Resposta final (curta)
Tabela: slug · curada (sim/não) · nº sem_dados · `DIVERGENTE`? · alertas. Depois: fichas com erro, fontes problemáticas e qualquer coisa estranha que os agentes relataram (ex.: espécie trocada, fonte fora do ar).
