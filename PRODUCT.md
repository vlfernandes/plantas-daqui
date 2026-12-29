# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Astro, gerado como site estático e publicado no GitHub Pages (decidido pelo idealizador em 21/12/2026); Dados vêm do pipeline Python do repositório (catálogo SQLite + fichas JSON), exportados no build. Funções no servidor só quando uma feature exigir (ex.: envio de fotos pela comunidade).

## Users

Brasileiros leigos que querem plantar nativas no quintal, varanda, vaso ou calçada e não sabem quais se dão bem na sua região — tem de ser usável por "minha avó, minha mãe". Público secundário: quem já se interessa por abelhas sem ferrão, passarinhos e conservação. Uso principal no celular, muitas vezes em 4G fraco.

## Product Purpose

Responder "moro aqui — quais nativas vão bem no meu quintal, como cuido delas, que bichos elas alimentam?": CEP/cidade/GPS → bioma → plantas curadas com foto, ficha de cultivo e selos. Sucesso: a pessoa digita o CEP, em segundos vê plantas bonitas e adequadas, abre uma, entende como plantar e cuidar, e confia porque cada dado cita a fonte.

## Positioning

Cada dado de cultivo e fauna cita a fonte (manuais municipais, Embrapa, Flora e Funga do Brasil, ASPCA/MSD), com regras explícitas e conservadoras — é o diferencial contra o ChatGPT e contra blogs. A recomendação parte do lugar da pessoa (bioma do município) e só mostra espécies curadas; o catálogo completo (~35 mil nativas) fica na busca.

## Operating Context

Celular na mão, muitas vezes no quintal ou na rua olhando o espaço; a pessoa compara opções, favorita e volta depois. Sem login: favoritos e "já visto" ficam no aparelho.

## Capabilities and Constraints

- Telas da v1: Início (CEP/cidade/GPS), Resultados com filtros (porte, luz, vaso/chão, frutífera, abelhas, aves, sem relatos de toxicidade para pets, calçada com fio/largura), Ficha, Explorar (feed que prioriza o não visto), Favoritos, Busca (todas as ~35 mil espécies).
- Só espécies com ficha completa aparecem nas recomendações; as outras têm página simples a partir do catálogo.
- O site nunca diz que uma planta é segura para bichos. As regras de pets, calçada, fontes e fotos estão em `REGRAS.md`.
- Nada de texto ou foto protegida (Lorenzi, WikiAves etc.).
- Rápido em 4G fraco; bom para buscadores (uma página por espécie).
- "Onde conseguir mudas" lista programas públicos; lojas ficam para depois. Sem anúncios.

## Brand Commitments

Nome: **Plantas Daqui** (decidido em 21/12/2026). O idealizador quer um site bonito, atual, com animação — "não vamos economizar nisso". Não tem referências visuais próprias; o visual genérico de "app de planta" (verde-sálvia, vaso recortado em fundo branco) é o que evitar.

## Evidence on Hand

- `curadoria/fichas/*.json`: fichas com citações; `curadoria/fontes.yaml` e `curadoria/fontes.d/`: fontes. O site mostra as contagens.
- Fotos licenciadas do iNaturalist referenciadas nas fichas (URL, autor, licença).
- Catálogo SQLite gerado por `scripts/construir_catalogo.py` (Flora e Funga do Brasil, CC-BY 4.0; municípios × biomas do IBGE).
- Há pessoas usando o site desde dezembro de 2026, e as visitas são contadas (`docs/medir.md`), mas os números não ficam no repositório. Não há depoimentos, parceiros nem imprensa registrados: não inventar.

## Product Principles

1. Fonte em tudo: nenhum dado de cultivo, fauna ou segurança aparece sem citação.
2. Na dúvida, não afirmar: "sem dados" é melhor que um "seguro" errado.
3. Lugar primeiro: a pessoa começa pelo onde mora, não por nomes em latim.
4. Bonito e leve ao mesmo tempo: encanto visual sem pesar no 4G.
5. Linguagem de gente: nome popular na frente, termo técnico explicado.

## Accessibility & Inclusion

Público inclui pessoas idosas e pouco familiarizadas com tecnologia: texto legível, alvos de toque generosos, contraste WCAG AA, respeitar "reduzir movimento" nas animações.
