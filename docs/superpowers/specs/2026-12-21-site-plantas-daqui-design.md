# Plantas Daqui — design do site (etapa 3)

*21/12/2026 · status: aguardando aprovação*
*Base: [design do produto](../../2026-12-20-plantas-nativas-design.md) (§5.3–5.4, §5.4.1, §5.4.2) · [PRODUCT.md](../../../PRODUCT.md)*

Legenda: **(decidido)** = dito pelo idealizador · **(call)** = escolha minha, corrigível.

## 1. Intenção

Pôr no ar a v1 do site público: alguém digita o CEP no celular e, em segundos, vê nativas bonitas e adequadas à sua região, abre uma ficha, entende como plantar e confia porque cada dado cita a fonte. O idealizador quer um site **bonito, atual, com animação — "não vamos economizar nisso"** **(decidido)**, feito com a skill impeccable **(decidido)**.

## 2. Objetivos, não-objetivos, anti-objetivos

**Objetivos**
- Telas da v1: Início, Resultados (com filtros), Ficha da curada, Página de espécie do catálogo, Explorar, Favoritos, Busca, Sobre/Fontes.
- Visual "Mapa dos biomas" (§5) com a animação-assinatura do alfinete e do bioma acendendo.
- Rápido em 4G fraco; uma página por espécie para buscadores.
- Todo dado exibido mantém a citação; "sem dados" aparece, não some.

**Não-objetivos (agora)**
- Lojas, afiliados e "Onde conseguir" (etapa 2b, adiada **(decidido)**).
- Contas, comentários, envio de fotos, combinações/consórcios, ocorrência por município.

**Anti-objetivos**
- Cara de "app de planta" genérico: verde-sálvia, vaso recortado em fundo branco, grade de cartões de loja.
- Animação que atrasa a resposta ou atrapalha quem tem "reduzir movimento".
- Afirmar mais do que a ficha diz (ex.: "seguro para pets" sem a ressalva).

## 3. Restrições

- Site estático em **Astro** **(decidido)**, publicado no **GitHub Pages** por um workflow do GitHub Actions **(decidido em 21/12/2026)**. Limites que o build tem de respeitar: site publicado ≤ 1 GB, publicação em até 10 min, banda ~100 GB/mês (limite brando). Exige repositório público no plano grátis — publicar o repositório só com OK do idealizador.
- **Migrar para o Cloudflare depois (anotado, decidido):** quando entrarem links de afiliado (a política do GitHub Pages veda sites voltados principalmente a transações comerciais), quando uma feature precisar de função no servidor (ex.: envio de fotos) ou se os limites acima apertarem. No Cloudflare grátis o limite é 20 mil arquivos por site: as ~35 mil páginas de espécie do catálogo vão precisar de função que monta a página na hora ou do plano pago (US$ 5/mês, 100 mil arquivos). O build não deve depender de nada específico do GitHub além do workflow, para a troca ser só de destino.
- Dados vêm do repositório: `data/catalogo.sqlite` (catálogo, municípios × biomas) e `curadoria/fichas/*.json` + `curadoria/fontes.yaml`, exportados no build.
- Fotos só CC0/CC-BY/CC-BY-SA, com crédito visível; servidas a partir do iNaturalist (sem copiar para o repositório) **(call)**.
- Repositório aberto no futuro; só o idealizador junta e publica.
- WCAG AA, alvos de toque ≥ 44 px, respeito a `prefers-reduced-motion`.

## 4. Abordagens consideradas

**Hospedagem**
| | Trade-off |
|---|---|
| **Estático (escolhido)** — GitHub Pages agora, Cloudflare depois | Grátis, rápido, sem servidor para manter, combina com o fluxo "PR → build → publica". Dado novo só entra num novo build. |
| Servidor + banco (Next.js + Postgres) | Dinâmico de cara, mas custo, manutenção e superfície de ataque sem nenhuma feature da v1 que precise. |

**Ferramenta**
| | Trade-off |
|---|---|
| **Astro (escolhido)** | Feito para muitas páginas estáticas, HTML quase sem JS, ilhas interativas só onde precisa, adaptador oficial do Cloudflare. |
| Next.js export | React em tudo, mais JS no celular, export estático de 35 mil páginas mais lento. |
| Eleventy + JS puro | Mais leve, mas interações escritas na mão, mais difícil de manter com contribuições. |

**Visual** (rodada da impeccable, 21/12/2026): *Placa de feira* (sorteada), *Mapa dos biomas* e *O de sempre*. **Escolhido: Mapa dos biomas (decidido)** — o site é um mapa; casa diretamente com o mecanismo CEP → bioma.

## 5. Direção visual — Mapa dos biomas

**Mundo**
- **Fundo:** papel de mapa azul-acinzentado claro, curvas de nível finas como textura (SVG, não imagem).
- **Cor:** estratégia *Committed* por bioma — cada um dos seis biomas tem uma cor própria e saturada; ela é a única cor forte da página e a página inteira se tinge do bioma ativo (cabeçalho, alfinete, selos ativos, destaques). Sem bioma escolhido, o mapa mostra as seis cores. Paleta final definida no build, verificada para contraste AA **(call)**.
- **Tipo:** títulos em grotesca condensada de rótulo de mapa (caixa alta, espaçada nos rótulos pequenos); texto corrido em face de alta legibilidade (ex.: Atkinson Hyperlegible) **(call; face exata fechada no build, fora da lista de clichês da skill)**.
- **Componentes:** quadros de legenda com fio preto fino; selos como símbolos de legenda; coordenadas e escala como rótulos discretos; notas de fonte numeradas como notas de carta.
- **Mapa real:** contorno do Brasil e dos biomas a partir da malha aberta do IBGE (Biomas 1:250.000), simplificada para poucos KB; posição do município pelo centroide da malha municipal do IBGE.

**Telas**
- **Início:** título principal — *"Veja as plantas que são daqui."* **(call; a frase "O que nasce no seu chão?" foi rejeitada pelo idealizador)** — campo de CEP (com cidade como alternativa) e "usar minha localização". Mapa do Brasil com os seis biomas ao fundo. Ao buscar: o mapa aproxima até o município, o alfinete cai, o bioma acende na sua cor e a legenda sobe listando as primeiras plantas.
- **Resultados:** "Mata Atlântica · Curitiba-PR — N plantas" (N = curadas daquele estado + bioma). Município com mais de um bioma: abas com o predominante primeiro; dá para trocar o bioma manualmente. Lista em linhas de legenda: foto, nome popular, científico menor, selos (abelhas, aves, fruta, pets, calçada), porte e luz. Filtros como "camadas do mapa" ligáveis: porte, luz, vaso/chão, frutífera, abelhas, aves, seguro p/ pets*, calçada (com fio? largura? — regra de §5.4.2). Ordenação padrão: valor para a fauna.
- **Ficha (curada):** foto grande com crédito; nomes; selos; "Como cuidar" com símbolos de legenda (luz, rega, porte, crescimento, solo, poda, propagação, vaso/chão, calçada); calendário de floração e frutificação; "Quem ela alimenta"; alertas; **fontes como notas numeradas** ligadas a cada dado; campos sem dado escritos "sem dados"; botão de favoritar.
- **Espécie do catálogo (não curada):** nomes, família, biomas, estados, ameaçada?, foto se houver, aviso "ficha de cultivo ainda não disponível", link para a Flora e Funga do Brasil.
- **Explorar:** fotos grandes em sequência vertical, rótulo com bioma e região, prioriza as não vistas (guardadas no aparelho).
- **Favoritos:** lista salva no aparelho.
- **Busca:** por nome popular ou científico nas ~35 mil espécies; curadas primeiro em homônimos.
- **Sobre / Fontes:** como funciona, regras (pets, calçada, curada), lista de fontes, créditos e licenças.

**Movimento**
- Assinatura: aproximação do mapa → queda do alfinete → bioma acendendo → legenda subindo, orquestrados uma vez.
- Transição contínua da foto da lista para a ficha (View Transitions do navegador).
- Curvas de nível com deriva lenta no fundo.
- Tudo é progressivo: o conteúdo aparece mesmo sem JS ou animação; com "reduzir movimento", troca por cortes simples.

*\* "seguro p/ pets" = sem relatos de toxicidade nas fontes; o texto diz isso.*

## 6. Como funciona por trás

- **Exportação:** um script Python gera, antes do build, JSONs para o Astro: fichas curadas (com fontes resolvidas), catálogo resumido para as páginas de espécie, municípios (geocódigo, nome, UF, biomas, centroide), índice de busca em pedaços pequenos por prefixo, e a geometria simplificada dos biomas.
- **CEP → município:** ViaCEP no navegador devolve o código IBGE; o resto (biomas, plantas) vem dos arquivos do próprio site. Cidade: busca no arquivo de municípios. GPS: município com centroide mais próximo, calculado no próprio aparelho — a localização não sai do celular **(call)**; a tela confirma "parece que você está em X" e deixa trocar.
- **Plantas por região:** curadas com ocorrência no **estado + bioma** do município (Flora e Funga do Brasil), como no §5.3 do design do produto.
- **No aparelho:** favoritos e "já visto" em `localStorage`.
- **Interatividade:** ilhas pequenas (busca, filtros, explorar, favoritos, mapa); o resto é HTML estático.
- **Resultados só com curadas** (abordagem C, decidido em 20/12): o número exibido é o de curadas daquele estado + bioma. No fim da lista, um link "outras nativas do seu bioma no catálogo (ficha em construção)" leva à busca filtrada; espécies do catálogo nunca entram em filtros nem no ranking **(call)**.
- **Filtro de calçada:** usa exatamente `passa_calcada` de `nativas/ficha.py` (porte da ficha + `calcada = apta`; com fio, só porte ≤ 5 m e `sob_fiacao` não vetado; largura conforme §5.4.2). O filtro pergunta "tem fio?" e "largura da calçada" e explica o porquê **(call; regra já decidida)**.
- **Ameaçada no catálogo:** vem de `curadoria/pesquisa/ameacadas.csv` (Portaria MMA 1.783/2026) **(call)**.
- **Fotos no catálogo:** um job em cache, incremental e retomável busca fotos licenciadas aos poucos; página sem foto mostra um quadro de mapa com o nome, nunca imagem quebrada **(call)**.
- **Orçamento:** primeira tela utilizável em 4G lento; mapa e fontes leves; imagens com tamanho certo e carregamento preguiçoso **(call: metas exatas no plano)**.

## 7. Direction contract (impeccable)

- **THESIS:** O Plantas Daqui é um mapa: o lugar da pessoa é um alfinete e as plantas são a legenda do chão onde ela pisa; recusa a grade de cartões de loja de planta.
- **OWN-WORLD:** Papel de mapa azul-acinzentado com curvas de nível, seis cores de bioma como únicas cores fortes (a página se tinge do bioma ativo), fios pretos finos de legenda, rótulos condensados em caixa alta, notas de fonte numeradas.
- **STORY:** A pessoa entende que o site sabe o que é nativo do lugar dela, acredita porque vê o mapa reagir ao CEP e as fontes em cada dado, e abre e favorita plantas.
- **FIRST VIEWPORT:** No celular, título condensado grande no alto, campo de CEP largo logo abaixo como ação principal, mapa dos biomas ocupando o meio da tela, e o quadro de legenda ancorado no pé, mostrando as primeiras plantas assim que o bioma acende.
- **FORM:** Mapa dos biomas (cartografia do IBGE), 1º da minha lista ordenada (card IMPECCABLE'S PICK) · seed:c982f2d2ed5293e9
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

## 8. Deixado para o construtor

- Paleta exata dos biomas, faces tipográficas, escala e espaçamentos (fechados no build e registrados em DESIGN.md).
- Formato e tamanho dos pedaços do índice de busca.
- Algoritmo do explorar e do ranking "valor para a fauna" (proposta simples: contagem de grupos de fauna com dado + desempate por fotos).
- Domínio: plantasdaqui.com / .com.br estavam livres em 21/12/2026; o registro é com o idealizador.
