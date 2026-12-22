# Plantas Daqui — rodada 2 do site (desenho)

Data: 2026-12-22. Base: o site da etapa 3 (spec `2026-12-21-site-plantas-daqui-design.md`), já no `main`.
Tudo da spec anterior continua valendo (fontes, "sem dados", nunca "segura", calçada em `calcada.ts`,
estático, GitHub Pages, contrato visual "Mapa dos biomas" em DESIGN.md), salvo o que este documento muda.

## Por quê

O dono do projeto abriu o site e apontou: textos com cara de IA, Explorar sempre começando pela mesma
planta, grude da rolagem com trancos, cartão do Explorar pobre, falta de navegação fixa, mapa pouco
interativo, nomes confusos na busca (pitanga × pitangueira, jabuticabeira × jaboticaba), falta de
variedades (jabuticaba sabará, híbrida) e nenhum jeito barato de saber quando as fontes mudam.

## O que ele pediu (palavras dele, resumidas)

1. Tirar a cara de IA dos textos do site todo. Ex.: "uma foto de cada vez"; não precisa explicar tudo.
2. Mapa com divisões: estados, e dentro do estado as cidades, com zoom in/out para ir procurando. Caprichado,
   testado à mão.
3. Explorar: a ordem "não vistas primeiro" não parece funcionar (10 aberturas, mesma primeira planta).
4. Grude da rolagem no Explorar dá trancos às vezes; testar bem.
5. Mais informação no cartão do Explorar (frutífera, abelha…).
6. Cabeçalho fixo ou botão de voltar ao topo; no celular, talvez sem cabeçalho e com barra de abas embaixo,
   atual (Instagram, Nubank), casando com o design; o app futuro segue isso.
7. Deixar claro de quando são os dados — não em toda tela, na parte de como o site funciona.
8. Atualização eficiente: não refazer pesquisa à toa; vigiar algumas fontes e só disparar trabalho quando
   algo mudar.
9. Variedades conhecidas entram no plano.

## Decisões (minhas, onde ele não decidiu — corrigíveis)

### Explorar
- **Ordem**: a sessão guardada vale só para voltar (navegação para trás/frente). Abrir pelo link, digitar o
  endereço ou recarregar faz ordem nova, com as não vistas primeiro, embaralhadas. Guardar a semente e os
  vistos-do-começo no `history.state` da entrada (ou chave equivalente por entrada do histórico), não na sessão
  da aba.
- **Grude**: diagnosticar no navegador (roda, trackpad, toque emulado, teclado) e corrigir até não haver
  salto para trás nem briga com a rolagem. Se o grude não ficar estável no computador, ele sai do computador
  e fica só no celular. Com "reduzir movimento": sem grude.
- **Cartão**: além de biomas e estados, os selos que a ficha já tem com fonte: frutífera, abelhas, aves,
  borboletas, porte (faixas de `lib`), luz, vaso. Só o que é verdadeiro aparece; nada de "sem dados" ali.
  Mesmos ícones da ficha.
- **Texto do topo**: sai a explicação do mecanismo. Fica o título, uma frase curta e a contagem discreta.

### Navegação
- **Celular (< 48rem)**: barra de abas fixa embaixo — Início, Explorar, Favoritos, Buscar — ícone + rótulo,
  no idioma visual do site (reta, fio de borda, papel; aba ativa marcada com a cor do bioma, `--bioma-forte`),
  respeitando `safe-area-inset-bottom`. O cabeçalho do topo vira só a marca e rola junto com a página (sem
  navegação duplicada). O conteúdo ganha folga embaixo para a barra não cobrir nada (incluindo o Explorar
  de tela cheia e o rodapé).
- **Computador**: cabeçalho grudado no topo que some ao descer e volta ao subir. Com "reduzir movimento",
  só grudado, sem deslizar. Sem botão de voltar ao topo (o cabeçalho que volta resolve).

### Mapa com zoom (início)
- Nível Brasil: biomas como hoje + divisas dos estados (linha fina). Nível estado: divisas dos municípios do
  estado, carregadas sob demanda (`dados/malhas/<UF>.json`).
- Gestos: roda do mouse e pinça aproximam no ponto; arrastar move; botões + / − / "Brasil" no canto
  (foco visível, alvo ≥ 44 px). Tocar num estado aproxima até ele. Passar o mouse ou tocar num município
  mostra o nome; tocar de novo (ou clicar) escolhe a cidade — mesmo fluxo de quando a pessoa digita o CEP
  (região salva, legenda com as plantas). Esc volta um nível.
- CEP / cidade / localização continuam iguais e agora também desenham o contorno do município escolhido.
- Acessibilidade: o formulário continua sendo o caminho principal; o mapa é complemento. Botões com rótulo.
  "Reduzir movimento": zoom sem animação.
- Dados: malha intermediária do IBGE (API v3 de malhas, 2024), simplificada com mapshaper mantendo a
  topologia (sem buracos entre municípios), na mesma projeção de `projecao.json`, caminhos com 2 casas.
  `dados/malhas/estados.json` (27 caminhos) entra no HTML do início; cada `<UF>.json` só quando a pessoa entra
  no estado. Alvo: maior estado ≤ 80 KB comprimido.

### Busca
- Quando o mesmo nome popular leva a espécies diferentes, a linha das outras diz isso ("outra espécie também
  chamada pitanga"). A com ficha vem primeiro, como hoje.
- "achada por" mostra o nome com acentos (como está na fonte), não a forma normalizada.

### De quando são os dados
- Seção na página Sobre ("De quando são os dados"): data de cada base — Flora e Funga do Brasil (data em
  que baixamos e a versão do recurso), mapas do IBGE (biomas 1:250.000, malhas municipais), fotos do
  iNaturalist (data da coleta), revisão das fichas, listas de toxicidade, Portaria de ameaçadas. Gerado pelo
  exportador num `dados/versoes.json`, nada escrito à mão.

### Textos
- Revisão do site inteiro (páginas, rótulos, mensagens de erro, Sobre, títulos e descrições). Regras:
  frases curtas; dizer a coisa, não anunciar; não explicar o que a interface já mostra; sem tríades de efeito,
  sem "X decide Y", sem "não há…, e…", sem frases de transição; tom de alguém que entende de planta falando
  com vizinho. Fatos, números e citações não mudam (só a redação em volta). As frases de regra com fonte
  (Sobre) podem ser reescritas, mas cada afirmação continua apoiada na mesma fonte e local.

### Vigia de fontes (atualização barata)
- `scripts/vigiar_fontes.py`: só HTTP, sem modelo de linguagem, sem tokens. Lê `curadoria/vigia.yaml`
  (fontes vigiadas e como checar cada uma) e compara com `curadoria/vigia-estado.json` (commitado).
- Como checar: Flora (versão do recurso no IPT do JBRJ); IBGE (metadados das malhas); páginas (ASPCA, MSD,
  manuais de calçada, Portaria): ETag / Last-Modified / hash do texto normalizado; PDFs: hash do arquivo.
- Saída: lista das fontes que mudaram e das fichas que citam cada uma (pelo `fontes.json`), para refazer só
  essas. Opcional `--links`: confere se as 544 URLs ainda respondem (links quebrados).
- GitHub Actions semanal roda o vigia e, se algo mudou, abre uma issue com a lista. Ninguém pesquisa nada até
  alguém ler a issue e pedir a curadoria das fichas afetadas.

### Variedades conhecidas
- Campo opcional `variedades` na ficha: `[{nome, nota?, citacoes}]`, validado em `nativas/ficha.py`, exportado
  em `PlantaCompleta`, mostrado na ficha ("Variedades conhecidas") só quando existe. Os nomes entram na busca
  como apelidos ("sabará" acha a jabuticabeira, "achada por 'jabuticaba sabará'").
- Conteúdo: pesquisa com fonte para as 87 frutíferas com ficha, priorizando as que têm cultivo comercial
  (jabuticaba, pitanga, uvaia, cereja-do-rio-grande, araçá, cambuci, açaí, pupunha, cupuaçu, caju, cacau,
  guaraná, maracujás, goiabeira-serrana, abacaxi…). Fontes preferidas: Registro Nacional de Cultivares (MAPA),
  Embrapa, IAC, universidades. Sem fonte, não entra. Jabuticaba sabará/paulista: a Flora trata como
  *Plinia peruviana*; a ficha diz isso. Híbrida: só com fonte que diga o que ela é.

## Fora desta rodada
Lojas e afiliados; migração para Cloudflare; navegação A–Z por bioma; busca no meio do nome.

## Deixado para quem constrói
Ícones exatos da barra, tempos de animação dentro dos tokens, nível de simplificação da malha (dentro do
alvo de tamanho), forma de guardar o estado do Explorar por entrada do histórico.
