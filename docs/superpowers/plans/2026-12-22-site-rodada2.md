# Plantas Daqui — rodada 2 do site: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Corrigir e enriquecer o site da etapa 3 com o retorno do dono: Explorar, navegação fixa, mapa com estados e municípios, busca mais clara, data dos dados, textos sem cara de IA, vigia de fontes e variedades.

**Architecture:** O mesmo site Astro estático em `site/`, alimentado por `site/dados/` (gerado pelo exportador Python em `scripts/exportar_site.py`). Ilhas TypeScript em `site/src/scripts/`, lógica pura testável em `site/src/lib/`. Dados novos (malhas, versões, variedades) passam pelo exportador; nada é escrito à mão em `site/dados/`.

**Tech Stack:** Astro 7.5 (Node 24: `PATH=/opt/homebrew/opt/node@24/bin:$PATH`), TypeScript, vitest, `astro check`; Python 3.12 (`.venv/bin/python`), pydantic, pytest; mapshaper (devDependency em `site/`).

**Spec:** `docs/superpowers/specs/2026-12-22-site-rodada2-design.md` (e, por baixo, `docs/superpowers/specs/2026-12-21-site-plantas-daqui-design.md`). Contrato visual: `DESIGN.md`.

## Global Constraints

- Tudo da spec da etapa 3 vale: site 100% estático; links internos por `url()` de `lib/rotas.ts`; fotos só cc0/cc-by/cc-by-sa com crédito e link; "sem dados" nunca passa em filtro; nunca "segura" para pets ("sem relatos de toxicidade nas fontes"); calçada só por `calcada_fio_ok`/`calcada_largura_min` e constantes de `lib/calcada.ts`.
- Acessibilidade: WCAG AA, alvos ≥ 44 px, foco visível (anel de 3 px em `--bioma-forte`), `prefers-reduced-motion` troca animação por corte, tudo legível sem JS.
- Visual: o mundo "Mapa dos biomas" de `DESIGN.md` (papel `#e2ebf0`, fios, tons dos seis biomas, Sofia Sans Condensed nos títulos, Atkinson Hyperlegible Next no texto). Nada de vidro, pílula arredondada, sombra difusa ou gradiente que o DESIGN.md não tenha.
- npm: `npm_config_cache=/private/tmp/claude-501/s/136201487228/scratchpad/npm-cache` (o `~/.npm` da máquina tem arquivos do root).
- Testes: `cd site && npx vitest run`, `npx astro check`, `npm run build && npm run verificar`; `.venv/bin/python -m pytest -q` na raiz. Tudo verde antes de cada commit.
- Commits em português, terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Sem push, sem remoto.
- `data/` é ignorado pelo git (fontes brutas); `site/dados/` é versionado. Malhas brutas do IBGE já estão em `data/raw/malhas/` (`estados-intermediaria.geojson` + `<UF>.geojson` dos 27, propriedade `codarea`).
- Fatos, números e citações não mudam por causa de redação.
- Teste manual no navegador (preview `site-preview`, porta 4322, de `.claude/launch.json`; depois de `npm run build`) é parte da tarefa quando ela muda o que se vê ou se toca: celular 390×844 e computador 1440×900.

## Review Focus

1. Explorar reaberto pelo link (não pelo voltar) tem de trazer outra ordem, com as vistas no fim; voltar de uma ficha mantém ordem e lugar.
2. Rolagem do Explorar com roda, trackpad, toque e teclado: nunca pula para trás nem briga com o gesto.
3. Barra de abas do celular nunca cobre conteúdo clicável (fim das listas, rodapé, botão "Ver as N plantas", Explorar de tela cheia) e respeita a área segura do iPhone.
4. Mapa: tocar num município escolhe a cidade certa (geocódigo igual ao do `municipios.json`); zoom/arrasto não deixam o Brasil sumir do quadro; sem JS o mapa continua o de hoje.
5. Textos: nenhuma afirmação com fonte perde a fonte ou muda de sentido na reescrita.

---

### Task 1: Explorar — ordem nova a cada abertura, grude estável, cartão com selos

**Files:**
- Modify: `site/src/lib/explorar.ts`, `site/src/scripts/explorar.ts`, `site/src/pages/explorar.astro`
- Test: `site/src/lib/explorar.test.ts` (existe; acrescentar)

**Interfaces:**
- Produces: `sessaoExplorar(guardada: unknown, vistosAgora: string[], rand?: () => number): { semente: number; vistos: string[]; nova: boolean }` em `lib/explorar.ts` — devolve a guardada se válida, senão uma nova (`nova: true`).

- [ ] **Step 1: Testes que falham** em `explorar.test.ts`:
  - `sessaoExplorar(undefined, ['a'], () => 0.5)` → `nova: true`, `vistos: ['a']`, semente > 0.
  - `sessaoExplorar({ semente: 7, vistos: ['b'] }, ['a','b'])` → `{ semente: 7, vistos: ['b'], nova: false }`.
  - lixo (`{ semente: 'x' }`, `null`, `[]`) → `nova: true`.
  - duas aberturas novas com `rand` diferentes e os mesmos vistos → a primeira planta da `ordemExplorar` difere em ao menos um par de sementes de um conjunto de 10 (prova que reabrir muda a ordem), e as vistas ficam sempre no fim.
- [ ] **Step 2:** `npx vitest run src/lib/explorar.test.ts` → FAIL (função não existe).
- [ ] **Step 3: Implementar** `sessaoExplorar`. Na ilha: a sessão fica guardada **por entrada do histórico** (ex.: `history.replaceState({ ...history.state, explorar: s }, '')`, preservando o que o roteador do Astro guarda ali — conferir em `node_modules/astro` como o ClientRouter usa `history.state` e não quebrar a restauração de rolagem dele). Entrada nova (link, endereço digitado, recarregar) → sessão nova; voltar/avançar → a guardada. Tirar `sessionStorage` desta função.
- [ ] **Step 4: Grude.** Abrir o preview, reproduzir os trancos (roda, trackpad simulado com rolagem fina, toque em 390×844 com emulação, PageDown/espaço/setas) e achar a causa (suspeitas: `proximity` com itens mais altos que a tela, ponto de assento no cabeçalho, `html:has()` ligando o snap durante a rolagem, imagens preguiçosas). Corrigir. Critério: dez passadas para baixo e para cima sem salto para trás nem parada fora de uma foto no celular; no computador, se não ficar estável, o grude sai do computador (fica só abaixo de 64rem). Reduzir movimento: sem grude. Registrar no relatório a causa achada.
- [ ] **Step 5: Cartão.** Na legenda de cada item, depois de biomas/estados, uma linha de selos só com o que é verdadeiro no `PlantaResumo`: frutífera, abelhas, aves, borboletas, porte (rótulos/faixas já usados no site — reaproveitar de `lib/rotulos.ts`/`lib/ficha.ts`/`Selos.astro`, nada de faixa nova), luz, vaso (`vaso_ou_chao` = `vaso` ou `ambos`). Mesmos ícones da ficha (`SimbolosFicha.astro`/`Selos.astro`). Teste em vitest para a função que monta a lista de selos a partir de um `PlantaResumo` (flags falsas ou nulas não geram selo).
- [ ] **Step 6: Topo.** Trocar o parágrafo explicativo por uma frase curta sem explicar o mecanismo (a Task 6 revisa a redação final; aqui só tirar a explicação). Contagem discreta continua.
- [ ] **Step 7:** vitest, astro check, build, verificar → verdes. Teste manual: abrir /explorar/ pelo menu 5 vezes (primeira planta muda; vistas no fim), entrar numa ficha e voltar (mesma ordem e lugar).
- [ ] **Step 8: Commit** `fix(explorar): ordem nova a cada abertura, grude estável e selos no cartão`.

### Task 2: Navegação — barra de abas no celular, cabeçalho que some no computador

**Files:**
- Modify: `site/src/components/Cabecalho.astro`, `site/src/layouts/Base.astro`, `site/src/styles/base.css` (se preciso), páginas com elementos fixos/grudados que colidirem (ex.: barra de ação do início, coluna de camadas em `/onde/`)
- Create: `site/src/components/BarraAbas.astro`, `site/src/scripts/cabecalho.ts`
- Test: `site/src/lib/navegacao.test.ts` + `site/src/lib/navegacao.ts`

**Interfaces:**
- Produces: `abaAtual(pathname: string, base: string): 'inicio' | 'explorar' | 'favoritos' | 'buscar' | null` em `lib/navegacao.ts` (`/onde/` e `/planta/…` → `inicio`; `/especie/…` → `buscar`); `direcaoCabecalho(yAnterior: number, y: number, limiar: number): 'mostrar' | 'esconder' | 'manter'`.

- [ ] **Step 1: Testes que falham** para `abaAtual` (com base `/` e base `/plantas/`; rotas desconhecidas → `null`) e `direcaoCabecalho` (descer além do limiar → esconder; subir → mostrar; y < altura do cabeçalho → mostrar; movimento menor que o limiar → manter).
- [ ] **Step 2:** rodar → FAIL. **Step 3:** implementar.
- [ ] **Step 4: Barra de abas (< 48rem).** Fixa embaixo, quatro abas com ícone de traço (mesmo traço dos ícones do site) + rótulo curto, `aria-current="page"` na atual, alvo ≥ 44 px, `padding-bottom: env(safe-area-inset-bottom)`, papel com fio superior, aba ativa marcada com `--bioma-forte` (traço/realce no idioma do DESIGN.md). Usar a skill impeccable (craft-floor) para o acabamento. Cabeçalho do topo no celular: só a marca, rola com a página. `body` ganha folga inferior igual à altura da barra; conferir Explorar (alturas de tela cheia descontam a barra), rodapé, `/onde/`, ficha, busca, favoritos, 404. Sem JS a barra funciona (são links).
- [ ] **Step 5: Computador (≥ 48rem).** Cabeçalho `position: sticky`; `scripts/cabecalho.ts` usa `direcaoCabecalho` com rAF e passivo, desliza para cima ao descer e volta ao subir; com reduzir movimento, sem deslize (fica sempre visível). Não esconder com foco dentro dele nem com o topo da página.
- [ ] **Step 6:** testes, check, build, verificar. Teste manual nas duas larguras em todas as páginas principais, incluindo navegação pelo roteador (View Transitions) e voltar.
- [ ] **Step 7: Commit** `feat(nav): barra de abas no celular e cabeçalho que volta ao subir`.

### Task 3: Malhas de estados e municípios no exportador

**Files:**
- Modify: `nativas/geo.py`, `scripts/exportar_site.py`
- Create: `site/dados/malhas/estados.json`, `site/dados/malhas/<UF>.json` (27, gerados)
- Test: `tests/test_geo.py` (acrescentar), `tests/test_malhas.py`

**Interfaces:**
- Produces (Python): `montar_malha_estados(geojson) -> {"viewBox", "estados": {UF: d}}`; `montar_malha_uf(uf, geojson) -> {"uf", "caixa": [x, y, w, h], "municipios": [{"id": int, "d": str}]}`; `caminho_svg(geometria, casas=1)` ganha o parâmetro `casas`.
- Produces (dados): `site/dados/malhas/estados.json` e `site/dados/malhas/<UF>.json` como acima, na projeção de `projecao.json`; municípios com 2 casas; `caixa` = caixa envolvente projetada do estado.

- [ ] **Step 1: Testes que falham:** `caminho_svg(..., casas=2)` escreve 2 casas; `montar_malha_uf` devolve um `id` por feição (de `codarea`, int), caixa contendo todos os pontos; `montar_malha_estados` devolve as 27 siglas (o `codarea` do IBGE é o código numérico da UF — mapear para sigla com a tabela que o projeto já usa, ou acrescentar uma); geocódigos de todas as malhas = exatamente os 5.570 de `site/dados/municipios.json` mais as duas lagoas (4300001, 4300002), que ficam **fora** do arquivo (mesma regra `AREAS_NAO_MUNICIPAIS`).
- [ ] **Step 2:** FAIL. **Step 3:** implementar; no exportador, simplificar com mapshaper mantendo topologia (`-simplify <p>% keep-shapes`, entrada intermediária), uma passada por UF, como já é feito para os biomas. Escolher a porcentagem para o maior estado (MG) ficar ≤ 80 KB gzip sem buracos visíveis entre municípios no zoom de estado; registrar no relatório o tamanho de cada arquivo (bruto e gzip).
- [ ] **Step 4:** rodar o exportador (só a parte das malhas, ou tudo se for rápido), pytest verde, conferir que o resto de `site/dados/` não mudou (`git status`).
- [ ] **Step 5: Commit** `feat(dados): malhas de estados e municípios do IBGE para o mapa`.

### Task 4: Mapa com zoom — estados, municípios, escolher a cidade no mapa

**Files:**
- Modify: `site/src/components/Mapa.astro`, `site/src/scripts/inicio.ts`, `site/src/lib/zoom.ts`, `site/src/components/FormLugar.astro` (se o fluxo de escolha precisar de entrada nova), `site/src/pages/index.astro`
- Create: `site/src/scripts/mapaInterativo.ts` (ou nome equivalente), `site/src/lib/mapaGestos.ts`
- Test: `site/src/lib/mapaGestos.test.ts`, `site/src/lib/zoom.test.ts` (acrescentar)

**Interfaces:**
- Consumes: `dados/malhas/estados.json` (no HTML, em build), `dados/malhas/<UF>.json` (fetch sob demanda via `url()`), `municipios.json` (nomes; já usado pelo início), `lib/zoom.ts` (`Caixa`, `lerCaixa`, `escreverCaixa`, `interpolarCaixa`, `ajustarAspecto`).
- Produces: `zoomNoPonto(caixa: Caixa, fator: number, px: number, py: number, limites: Limites): Caixa`; `arrastar(caixa, dx, dy, limites): Caixa`; `limitar(caixa, limites): Caixa` (zoom entre o Brasil inteiro e ~25 km de largura; o quadro nunca sai do Brasil por completo); `nivelDaCaixa(caixa): 'brasil' | 'estado'`; `ufNoPonto`/`municipioNoPonto` resolvidos por elemento SVG (`data-uf`, `data-id`), não por geometria em JS.

- [ ] **Step 1: Testes que falham** para `zoomNoPonto` (o ponto sob o cursor fica parado; fator 1 não muda nada; não passa dos limites), `arrastar` (dx positivo move a caixa ao contrário; trava nos limites), `limitar`, `nivelDaCaixa`.
- [ ] **Step 2:** FAIL. **Step 3:** implementar a lógica pura.
- [ ] **Step 4: Interação** (usar a skill impeccable; ler `DESIGN.md`): divisas dos estados no SVG do início (linha fina em `--tinta`, `vector-effect: non-scaling-stroke`); roda do mouse e pinça (Pointer Events, dois ponteiros) aproximam no ponto; arrastar move (sem roubar a rolagem da página no celular: um dedo na página rola, gesto dentro do mapa com dois dedos ou depois de tocar no mapa — escolher e testar o que for mais natural); botões +, − e "Brasil" no canto (`<button>` com rótulo, foco visível). Tocar num estado aproxima até a `caixa` dele e carrega `<UF>.json` (indicador de carregando; erro de rede → mensagem curta e o estado continua clicável). Municípios: passar o mouse/tocar destaca e mostra o nome (rótulo HTML como o do alfinete); clicar/tocar de novo escolhe a cidade pelo mesmo caminho do formulário (região salva, alfinete, legenda com as plantas, link "Ver as N plantas"). Esc volta um nível. CEP/cidade/localização: além do que fazem hoje, carregam a UF e desenham o contorno do município escolhido. Reduzir movimento: sem animação de zoom. Sem JS: mapa de hoje, sem controles.
- [ ] **Step 5: Teste manual** (obrigatório, celular e computador): Brasil → SP → escolher Campinas pelo mapa (legenda certa); pinça e roda; arrastar até a borda; Esc; CEP 80010-000 desenha Curitiba; rede cortada ao entrar num estado; teclado só (Tab até os botões, Enter). Registrar no relatório o que foi testado e capturas.
- [ ] **Step 6:** testes, check, build, verificar (o início não pode crescer mais que o `estados.json` comprimido).
- [ ] **Step 7: Commit** `feat(mapa): zoom em estados e municípios e escolha da cidade no mapa`.

### Task 5: Busca — mesmo nome em espécies diferentes, "achada por" com acentos

**Files:**
- Modify: `nativas/exportar.py` (`blocos_busca`), `site/src/lib/busca.ts`, `site/src/scripts/busca.ts`, `site/src/pages/busca.astro`
- Test: `tests/test_exportar*.py` (o que cobre `blocos_busca`), `site/src/lib/busca.test.ts`

**Interfaces:**
- Produces: entrada de busca ganha o campo `n` (o nome como está na fonte, com acentos) quando difere de `t`; `buscar()` marca cada resultado com `mesmoNome: string | null` — o nome digitado que também pertence a outra espécie do resultado.

- [ ] **Step 1: Testes que falham:** exportador grava `n` com acento para "pitanga sem espinho"/"jabuticaba de folha grande"; `buscar('pitanga')` devolve a pitangueira primeiro e marca *Smilax lutescens* com `mesmoNome: 'pitanga'`; `buscar('jabuticabeira')` não marca nada.
- [ ] **Step 2:** FAIL. **Step 3:** implementar; na linha do resultado, "achada por “pitanga sem espinho”" usa `n`; quando `mesmoNome`, a linha diz que é outra espécie também chamada assim (redação curta, final na Task 6).
- [ ] **Step 4:** regenerar só os blocos de busca, conferir tamanho do maior bloco (antes 145 KB) no relatório; testes, build, verificar; teste manual com "pitanga", "jabuticaba", "ipê".
- [ ] **Step 5: Commit** `fix(busca): avisa quando o mesmo nome é de outra espécie; acentos no "achada por"`.

### Task 6: De quando são os dados

**Files:**
- Modify: `scripts/exportar_site.py`, `nativas/exportar.py`, `site/src/pages/sobre.astro`, `site/src/lib/sobre.ts`
- Create: `site/dados/versoes.json` (gerado)
- Test: `tests/test_versoes.py`, teste vitest da formatação de datas se houver função nova

**Interfaces:**
- Produces: `versoes.json` = lista `[{ "id", "nome", "data": "AAAA-MM-DD", "detalhe"?, "url" }]` com: Flora (meta `flora_baixada_em` do `catalogo.sqlite` + versão do recurso se o DwC-A trouxer), mapas de biomas IBGE (metadado do shapefile ou ano da edição), malhas municipais IBGE (data do download em `data/raw/malhas`, gravar num arquivo de metadados na hora do download), fotos (data de `fotos_catalogo.json`/das fichas), revisão das fichas (data do último commit em `curadoria/fichas` via git, ou data gravada na ficha se existir), ASPCA, MSD e Portaria (data de consulta já registrada em `fontes.yaml`/`fontes.json`, se houver; se não houver, a Task 8 passa a registrar).

- [ ] **Step 1: Testes que falham** para a montagem de `versoes.json` com entradas falsas (datas em ISO; item sem data não entra; ordem estável).
- [ ] **Step 2:** FAIL. **Step 3:** implementar; seção "De quando são os dados" no Sobre, perto de "Do CEP às plantas", lista curta com data por base (formato "dez. 2026") e link. Não aparece em outras páginas.
- [ ] **Step 4:** testes, build, verificar, olhar a seção nas duas larguras. **Step 5: Commit** `feat(sobre): de quando são os dados`.

### Task 7: Variedades conhecidas — estrutura

**Files:**
- Modify: `nativas/ficha.py` (modelo), `nativas/exportar.py` (`planta_completa`, `blocos_busca`), `site/src/lib/tipos.ts`, `site/src/pages/planta/[slug].astro` (seção nova), `curadoria/prompts/` (instrução para pesquisar variedades), `curadoria/README.md`
- Test: `tests/test_ficha*.py`, `tests/test_exportar*.py`, vitest se houver lógica nova

**Interfaces:**
- Produces: `Ficha.variedades: list[Variedade] | None`, `Variedade = {nome: str, nota: str | None, citacoes: list[Citacao]}` (mesmo tipo de citação das outras afirmações; ao menos uma); exportado em `PlantaCompleta.variedades` com citações como índices de `fontes.json`; nomes das variedades entram na busca como apelidos da espécie (ex.: "jabuticaba sabara" → jabuticabeira, `n` = "jabuticaba sabará").

- [ ] **Step 1: Testes que falham:** validação recusa variedade sem citação; exportador leva variedades com índices de fonte; busca acha a espécie pelo nome da variedade; ficha sem variedades não mostra a seção.
- [ ] **Step 2:** FAIL. **Step 3:** implementar; seção "Variedades conhecidas" na ficha (lista nome + nota + notas de fonte como o resto da ficha).
- [ ] **Step 4:** testes, build, verificar. **Step 5: Commit** `feat(fichas): campo de variedades conhecidas, na ficha e na busca`.

### Task 8: Vigia de fontes

**Files:**
- Create: `nativas/vigia.py`, `scripts/vigiar_fontes.py`, `curadoria/vigia.yaml`, `curadoria/vigia-estado.json`, `.github/workflows/vigia.yml`
- Modify: `curadoria/README.md` (como usar)
- Test: `tests/test_vigia.py` (HTTP falso injetado; nenhum acesso à rede nos testes)

**Interfaces:**
- Produces: `checar(fonte: FonteVigiada, get: Callable) -> Marca` (`Marca = {versao?, etag?, modificado?, hash?}`); `comparar(estado_antigo, marcas) -> list[Mudanca]`; `fichas_afetadas(mudancas, fontes_json, fichas) -> dict[fonte_id, list[slug]]`. CLI: `python scripts/vigiar_fontes.py [--gravar] [--links] [--saida relatorio.md]`; código de saída 0 sem mudança, 10 com mudança, 1 erro.

- [ ] **Step 1: Testes que falham:** versão do IPT mudou → mudança; ETag igual → sem mudança; página com só data/hora diferente no rodapé não conta (normalização do texto tira scripts, estilos, espaços e números de data comuns); fonte fora do ar → aviso, não mudança; `fichas_afetadas` usa as citações de `fontes.json`/fichas; `--links` lista URLs que respondem ≥ 400.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. `vigia.yaml` começa com: Flora (IPT `lista_especies_flora_brasil`, método `ipt`), malhas e biomas IBGE (metadados da API), ASPCA (listas de tóxicas e não tóxicas para cães e gatos), MSD, manuais de calçada citados em `curadoria/pesquisa/calcada.md`, Portaria de ameaçadas. Rodar uma vez com `--gravar` para criar o estado inicial (rede liberada nesta tarefa: só GET nessas URLs públicas).
- [ ] **Step 4:** workflow `vigia.yml`: semanal (segunda, 9h BRT) + manual; roda o script; se código 10, abre issue com o relatório (`gh issue create`, permissão `issues: write`); não faz commit nem push de nada. Documentar no README da curadoria o ciclo: issue → pedir curadoria só das fichas afetadas → exportar → juntar.
- [ ] **Step 5:** pytest verde. **Step 6: Commit** `feat(curadoria): vigia de fontes sem custo de pesquisa`.

### Task 9: Variedades conhecidas — pesquisa (conteúdo)

**Files:**
- Modify: `curadoria/fichas/<slug>.json` das frutíferas onde houver variedade com fonte; `curadoria/fontes.yaml`; regenerar `site/dados/`
- Create: `curadoria/pesquisa/variedades.md` (o que foi procurado, onde, o que achou e o que não achou)

- [ ] **Step 1:** lista das 87 frutíferas com ficha; priorizar as de cultivo comercial (jabuticabeira, pitangueira, uvaia, cerejeira-do-rio-grande, araçá, cambuci, açaizeiro, pupunheira, cupuaçuzeiro, cajueiro, cacaueiro, guaraná, maracujás, goiabeira-serrana, abacaxi, umbuzeiro, mangabeira, bacurizeiro, camu-camu, taperebazeiro, butiazeiro, juçara). Fontes: Registro Nacional de Cultivares (MAPA), Embrapa, IAC, universidades e revistas científicas. Sem fonte, não entra.
- [ ] **Step 2:** extração e revisão em agentes separados, como o ciclo de `curadoria/README.md` (o revisor não viu a extração). Jabuticabeira: dizer que a Flora trata sabará e paulista como *Plinia peruviana*; "híbrida" só com fonte que diga o que é.
- [ ] **Step 3:** `validar_fichas.py` → ok; exportar; testes, build, verificar; conferir na ficha da jabuticabeira e na busca ("sabará").
- [ ] **Step 4: Commit** `curadoria: variedades conhecidas das frutíferas, com fonte`.

### Task 10: Textos sem cara de IA (site inteiro)

**Files:**
- Modify: todas as páginas e componentes com texto em `site/src/` (inclusive `lib/sobre.ts`, mensagens das ilhas, `titulo`/`descricao` das páginas, 404), sem mexer em fatos, números nem citações

- [ ] **Step 1:** levantar todos os textos visíveis (grep em `.astro` e nos `textContent`/mensagens das ilhas) num arquivo de trabalho com antes/depois.
- [ ] **Step 2:** reescrever seguindo a spec (frases curtas; dizer, não anunciar; não explicar o que a interface mostra; sem tríades de efeito, sem "X decide Y", sem "não há…, e…", sem transições de redação; travessão só onde é normal no português). Frases de regra com fonte: mesma fonte e mesmo local por afirmação. Usar a referência `clarify` da skill impeccable.
- [ ] **Step 3:** testes que conferem textos atualizados junto (não afrouxar asserções de fato). vitest, check, build, verificar. Ler as páginas principais no navegador nas duas larguras.
- [ ] **Step 4: Commit** `texto: revisão do site inteiro, mais direto`.
