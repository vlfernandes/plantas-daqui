---
name: Plantas Daqui
description: Um mapa dos biomas do Brasil que acende na cor do lugar da pessoa e lista, como legenda, as nativas que se dão bem ali.
colors:
  papel: "#e2ebf0"
  papel-claro: "#f1f5f7"
  tinta: "#14191f"
  tinta-suave: "#4a5866"
  ardosia: "#3d4f60"
  ardosia-forte: "#24384a"
  ardosia-clara: "#d0dbe3"
  amazonia: "#00952b"
  amazonia-forte: "#00721c"
  amazonia-claro: "#d8f1db"
  caatinga: "#d84b00"
  caatinga-forte: "#a13000"
  caatinga-claro: "#ffe2d5"
  cerrado: "#b96c00"
  cerrado-forte: "#884c00"
  cerrado-claro: "#fae6cd"
  mata-atlantica: "#009389"
  mata-atlantica-forte: "#007069"
  mata-atlantica-claro: "#ccf3ee"
  pampa: "#7d8b00"
  pampa-forte: "#5a6400"
  pampa-claro: "#e8edcf"
  pantanal: "#0084df"
  pantanal-forte: "#005fa6"
  pantanal-claro: "#d5edff"
  erro-fundo: "#fff2ef"
typography:
  h1:
    fontFamily: "Sofia Sans Condensed Variable, Arial Narrow, Roboto Condensed, sans-serif"
    fontSize: "clamp(2.75rem, 1.4rem + 6vw, 5.75rem)"
    fontWeight: 820
    lineHeight: 0.9
    letterSpacing: "-0.012em"
  h2:
    fontFamily: "Sofia Sans Condensed Variable, Arial Narrow, Roboto Condensed, sans-serif"
    fontSize: "clamp(1.75rem, 1.3rem + 2vw, 2.625rem)"
    fontWeight: 820
    lineHeight: 0.95
    letterSpacing: "-0.005em"
  h3:
    fontFamily: "Sofia Sans Condensed Variable, Arial Narrow, Roboto Condensed, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 820
    lineHeight: 1.05
    letterSpacing: "0.01em"
  lead:
    fontFamily: "Atkinson Hyperlegible Next Variable, Atkinson Hyperlegible, system-ui, sans-serif"
    fontSize: "clamp(1.125rem, 1.05rem + 0.35vw, 1.3125rem)"
    lineHeight: 1.55
  body:
    fontFamily: "Atkinson Hyperlegible Next Variable, Atkinson Hyperlegible, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.55
  small:
    fontFamily: "Atkinson Hyperlegible Next Variable, Atkinson Hyperlegible, system-ui, sans-serif"
    fontSize: "0.9375rem"
    lineHeight: 1.3
  label:
    fontFamily: "Sofia Sans Condensed Variable, Arial Narrow, Roboto Condensed, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: "0.09em"
rounded:
  none: "0"
  pin: "50%"
spacing:
  e-1: "0.25rem"
  e-2: "0.5rem"
  e-3: "0.75rem"
  e-4: "1rem"
  e-5: "1.5rem"
  e-6: "2rem"
  e-7: "3rem"
  e-8: "4.5rem"
  e-9: "7rem"
components:
  campo-cep:
    backgroundColor: "{colors.papel-claro}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.none}"
    height: "3.5rem"
    padding: "0 1rem"
  botao-cep:
    backgroundColor: "{colors.ardosia-forte}"
    textColor: "{colors.papel-claro}"
    typography: "{typography.h3}"
    rounded: "{rounded.none}"
    padding: "0 1.5rem"
  botao-cep-hover:
    backgroundColor: "{colors.tinta}"
  legenda:
    backgroundColor: "{colors.papel-claro}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.none}"
  legenda-cabeca:
    backgroundColor: "{colors.ardosia-clara}"
    padding: "0.75rem 1rem"
  linha-planta:
    backgroundColor: "{colors.papel-claro}"
    textColor: "{colors.tinta}"
    padding: "1rem"
  linha-planta-hover:
    backgroundColor: "{colors.ardosia-clara}"
  selo:
    backgroundColor: "{colors.papel-claro}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.none}"
    size: "1.875rem"
  chip-bioma:
    backgroundColor: "{colors.ardosia-clara}"
    textColor: "{colors.tinta}"
    typography: "{typography.label}"
    padding: "0.25rem 0.75rem"
---

# Design System: Plantas Daqui

## Overview

**Creative North Star: "O Mapa dos Biomas"**

O site é uma carta de cartografia: papel azul-acinzentado com curvas de nível quase invisíveis, tinta quase preta, fios finos de legenda e rótulos condensados em caixa alta. O lugar da pessoa é um alfinete; as plantas são a legenda do chão onde ela pisa. Nada aqui é cartão de loja de planta, nem verde-sálvia, nem vaso recortado em fundo branco.

A cor é um sinal, não um enfeite. Em repouso a página é neutra (ardósia sobre papel). Quando o CEP resolve um bioma, o `<html>` recebe `data-bioma` e a página inteira se tinge, em 700 ms, com os três tons daquele bioma. Os seis biomas são as únicas cores fortes do sistema. Cantos retos, caixas desenhadas com fio, densidade de legenda: o sistema lê como documento de referência, com a ficha e as fontes sempre à mão.

**Key Characteristics:**
- Papel e tinta como base; cor vem só do bioma ativo.
- Fios pretos de 1 px (legenda) e 2 px (campo, ação) em vez de sombras e cantos arredondados.
- Títulos condensados em caixa alta; texto corrido em grotesca hiperlegível.
- Alvos de toque de 44 px, anel de foco de 3 px na cor do bioma, movimento que respeita `prefers-reduced-motion`.
- Fonte e crédito de foto visíveis em cada dado.

## Colors

Papel azul-acinzentado, tinta quase preta e seis biomas vivos; um único bioma tinge a página por vez.

### Primary
- **Tinta do bioma** (`--bioma`, por bioma, ver abaixo): cor viva de cartografia: áreas do mapa, alfinete, faixas. Mínimo 3:1 sobre o papel. Nunca para texto corrido.
- **Tinta forte do bioma** (`--bioma-forte`): mesma matiz, escura. Texto, links, anel de foco e fundos com texto branco (4,5:1 nos dois sentidos).
- **Tinta pálida do bioma** (`--bioma-claro`): fundo de cabeça de quadro, hover de linha e chip; texto em tinta por cima.

### Neutral
- **Papel de Carta** (#e2ebf0): fundo de toda a página.
- **Papel Claro** (#f1f5f7): quadros, campos e linhas de legenda.
- **Tinta de Impressão** (#14191f): texto, fios, hover escuro de botão.
- **Tinta Suave** (#4a5866): científico em itálico, placeholders, créditos.
- **Ardósia** (#3d4f60 / forte #24384a / clara #d0dbe3): estado sem bioma escolhido.
- **Rosado de Erro** (#fff2ef): só o fundo do campo com `aria-invalid`.

### Biomas (vivo / forte / claro)
Amazônia #00952b / #00721c / #d8f1db. Caatinga #d84b00 / #a13000 / #ffe2d5. Cerrado #b96c00 / #884c00 / #fae6cd. Mata Atlântica #009389 / #007069 / #ccf3ee. Pampa #7d8b00 / #5a6400 / #e8edcf. Pantanal #0084df / #005fa6 / #d5edff. Os valores ficam em hex; o contraste é testado em `tests/contraste.test.ts`.

### Named Rules
**The Um-Bioma-por-Vez Rule.** Só um conjunto de bioma vale por tela; nenhuma tela mistura duas cores de bioma fora do mapa e da legenda de biomas.

**The Cor-é-Sinal Rule.** Cor forte só aparece como bioma ativo. Sem acento decorativo; o resto é papel e tinta.

## Typography

**Display / Label Font:** Sofia Sans Condensed Variable (Arial Narrow, Roboto Condensed, sans-serif). Rótulo de mapa: estreita, pesada, em caixa alta.
**Body Font:** Atkinson Hyperlegible Next Variable (Atkinson Hyperlegible, system-ui, sans-serif). Desenhada para baixa visão; serve a leitores idosos.

### Hierarchy
- **H1** (820, clamp 2.75 a 5.75rem, 0.9, -0.012em, caixa alta): uma por página, o lugar ou a promessa.
- **H2** (820, clamp 1.75 a 2.625rem, 0.95, caixa alta): nome do bioma e seções.
- **H3** (820, 1.375rem, 1.05, 0.01em, caixa alta): subseções de ficha.
- **Lead** (clamp 1.125 a 1.3125rem): frase de apoio ao título.
- **Body** (400, 1.0625rem, 1.55, medida 66ch): texto corrido; nome popular em 700, 1.1875rem.
- **Small** (0.9375rem): científico em itálico, alternativas, créditos.
- **Label** (650, 0.875rem, +0.09em, caixa alta): legendas, nomes de campo, metadados, medidas (porte e luz) em 1rem.

### Named Rules
**The Popular-na-Frente Rule.** O nome popular vem primeiro, em peso 700; o científico vem abaixo, em itálico suave.

**The Números-Alinhados Rule.** CEP, medidas e larguras usam `font-variant-numeric: tabular-nums`.

## Layout

Coluna única no celular, que é o uso principal; contêiner de 76rem com margem lateral `clamp(1rem, 0.6rem + 2vw, 2.5rem)`. Escala de espaço de 0.25 a 7rem (`--e-1` a `--e-9`); blocos se agrupam com `--e-2` a `--e-5` e as seções respiram com `--e-7` a `--e-9`. Pontos de quebra em uso: 30rem, 48rem, 60rem, 64rem. O cabeçalho é uma faixa de seis cores (ou do bioma ativo) com 6 px, a marca com o alfinete e um chip com o bioma ativo. As linhas de planta são grade de foto 4.5rem mais texto, separadas por fio, nunca cartões soltos.

## Elevation & Depth

Plano por padrão: a profundidade vem de fios pretos, papel claro sobre papel e fundos pálidos de bioma. Sombra só onde algo realmente flutua sobre a carta.

**Shadow Vocabulary:**
- Painel suspenso (`0 12px 28px -12px rgb(20 25 31 / 0.35)`): quadros que pousam sobre o mapa na página inicial.
- Lista de sugestões (`0 10px 24px -8px rgb(20 25 31 / 0.3)`): a lista de cidades abaixo do campo.
- Alfinete do mapa (`drop-shadow(0 3px 2px rgb(20 25 31 / 0.28))`): só o alfinete.

### Named Rules
**The Fio-Antes-da-Sombra Rule.** Separar com fio; sombra só para o que flutua e sempre difusa e baixa, nunca deslocada e dura.

## Shapes

Cantos retos (0) em campos, botões, quadros, selos e chips. O único redondo é o círculo (50%) do alfinete e de marcadores. Contornos são fios de 1 px (`--fio`) e 2 px (`--fio-grosso`) na cor da tinta. O mapa e as curvas de nível dão a forma orgânica; a interface em volta fica ortogonal.

## Components

### Símbolo
Uma folha dividida pelas nervuras em seis partes, uma por bioma, com as cores vivas de sempre: não muda quando a página é tingida. Desenho único em `site/src/lib/marca.mjs`, usado no cabeçalho, nos ícones (`scripts/gerar_icones.mjs`) e na prévia de link. O alfinete continua sendo só o lugar da pessoa no mapa, nunca a marca.

### Campo de CEP
Quadro de fio grosso em papel claro, 3.5rem de altura, número grande (1.5rem, tabular, +0.04em) e botão colado à direita. Foco: anel de 3 px em `--bioma-forte` com 3 px de folga, desenhado no quadro inteiro. Erro: fundo rosado e mensagem por escrito, nunca só cor.

### Botão de ação
Retângulo reto em `--bioma-forte`, texto branco em Sofia Sans 820, 1.25rem, caixa alta, separado do campo por fio grosso. Hover vai para tinta. Foco: anel interno de tinta com filete branco de 6 px.

### Link de ação
Texto em `--bioma-forte`, peso 700, sublinhado de 1 px que engrossa para 2 px no hover, altura de toque de 44 px.

### Legenda (quadro)
Papel claro com fio de 1 px, no pé do mapa. Até a pessoa escolher a cidade, mostra a chave dos seis biomas em duas colunas, com amostras de 1.375 por 0.875rem.

### Cartão da cidade
Toma o lugar da legenda quando há cidade escolhida. Cabeça em `--bioma-claro` com o bioma em 1.75rem na cor forte, o X de 44 px no canto, a cidade-UF mais leve embaixo e, se houver, "Também:" e o outro bioma. Fecha com o botão de ação "Ver as N plantas" na largura toda. Fica preso ao pé do mapa; entre 36 e 60rem vira uma faixa, com o botão ao lado; a partir de 60rem pousa no canto de baixo à direita, com 20rem. É grudado (`sticky`): o botão nunca sai da tela por baixo.

Com a cidade escolhida, a ação forte da tela é só a do cartão (o botão do CEP fica em papel). No celular o mapa toma o lugar do título e do formulário, que voltam com o X.

### Linha de planta
Foto quadrada de 4.5rem com fio (quadro vazio de mapa quando falta foto), nome popular, científico, selos, porte e luz, crédito. Fio entre linhas; hover em `--bioma-claro`; foco com contorno interno.

### Fotos da planta
Na ficha, a principal leva a etiqueta "Ver as 10 fotos"; as outras ficam em "Mais fotos", numa fileira que desliza de lado (grade a partir de 60rem), cada uma com o crédito. No Explorar, o quadro da foto desliza de lado, com o contador "3 de 10" no canto e setas só com mouse.

### Visualizador
Tela cheia em tinta, a única superfície escura do site: contador e X em cima, foto inteira no meio, crédito e link embaixo (deitado, tudo na faixa de cima). Setas só com mouse; no toque, desliza-se. Voltar, Esc e X fecham.

### Selos
Quadrinho de 1.875rem, fio de 1 px, ícone de traço único de 1.75 na cor do texto, com texto oculto para leitor de tela e `title`. O selo de calçada alarga para mostrar a condição escrita.

Quatro dizem algo sobre a planta em si, sempre com ícone e texto: ameaçada de extinção, espinhos, só existe no Brasil, cresce rápido. **Ameaçada** é o único em tinta cheia com texto claro, para se destacar em qualquer bioma sem cor nova; os outros seguem o quadrinho comum. Só há selo com dado de fonte, e a falta dele nunca é lida como "não tem espinhos" (por isso não existe filtro "sem espinhos").
- Explorar: ameaçada é uma aba sobre a foto, presa à legenda. Embaixo, no máximo quatro selos, nesta ordem: espinhos, só no Brasil, cresce rápido, fruta, abelhas, aves, porte, luz, vaso, borboletas.
- Ficha: todos os que valem, e cada um leva ao dado ou à nota da fonte.
- Linha de planta: só ameaçada e espinhos. Cresce rápido, só no Brasil e ameaçada são camadas.

### Chip de bioma
Fio de 1 px, fundo `--bioma-claro`, rótulo em caixa alta, amostra de cor ao lado.

### Mapa e Curvas de nível
Mapa dos biomas em SVG, cada área com `data-bioma` herdando o próprio tom; curvas de nível ao fundo (z-index -1), derivando a 150 s.

### Notas de fonte
Referências numeradas por dado, listadas ao pé de cada ficha e no rodapé; sempre visíveis.

## Do's and Don'ts

### Do:
- **Do** deixar a página neutra até haver bioma, e tingir tudo via `data-bioma` no `<html>`.
- **Do** usar fio de 1 px para separar e 2 px para campo e ação; cantos em 0.
- **Do** usar texto em `--bioma-forte` ou tinta; `--bioma` só em áreas, alfinete e faixas.
- **Do** dar 44 px (`--alvo`) a todo alvo de toque e anel de foco de 3 px.
- **Do** manter nome popular em 700 na frente e científico em itálico, com `--tinta-suave`.
- **Do** citar a fonte e o crédito da foto junto de cada dado.
- **Do** transformar movimento em corte sob `prefers-reduced-motion`.

### Don't:
- **Don't** usar verde-sálvia, vaso recortado em fundo branco ou grade de cartões de loja de planta.
- **Don't** misturar dois biomas como acento na mesma tela, nem usar cor forte fora do bioma.
- **Don't** arredondar cantos de campos, botões, quadros ou selos.
- **Don't** usar sombra dura e deslocada; sombras são difusas e raras.
- **Don't** afirmar "seguro" sem fonte; "sem dados" vale mais que um selo errado.
- **Don't** dar à cor o único trabalho de comunicar erro ou estado.
