# Site de plantas nativas para jardim — documento de design

*20/12/2026 · status: aprovado em 20/12/2026*
*Pesquisa de apoio: [../pesquisa.md](../pesquisa.md) · Transcrições: [../transcricoes.md](../transcricoes.md)*

Legenda: **(decidido)** = dito pelo idealizador · **(proposta)** = sugestão minha, corrigível.

---

## 1. Intenção e porquê

O paisagismo brasileiro é dominado por plantas exóticas. Existe um público crescente que quer plantar nativas — por beleza, por conservação, pelas abelhas sem ferrão e pelos passarinhos — mas descobrir **o que plantar na minha região e como cuidar** hoje exige garimpar bases científicas (speciesLink, Flora do Brasil), nomes em latim e PDFs. O vídeo que originou a ideia ensina um caminho de 7 passos que o próprio autor admite "não ser pra qualquer um"; nos comentários, as pessoas pedem combinações prontas por cidade ou simplesmente recorrem ao ChatGPT.

O produto é um **site gratuito, simples e mobile-first** que responde: *"Moro aqui — quais nativas vão bem no meu quintal, como cuido delas, que bichos elas alimentam e onde consigo?"* **(decidido)**

**Público (decidido):** quem procura árvores/plantas nativas para plantar e quer saber quais se dão bem na sua região; e o público do vídeo (abelhas, conservação, jardim vivo). Tem de ser usável por "minha avó, minha mãe".

**Sucesso:** a pessoa digita o CEP, em segundos vê plantas bonitas e adequadas com foto, abre uma, entende como plantar e cuidar, e confia na informação porque ela cita a fonte.

## 2. Objetivos, não-objetivos, anti-objetivos

**Objetivos**
- Localização → bioma → lista de nativas adequadas, com foto já na lista. **(decidido)**
- Ficha da planta com um **padrão próprio de cultivo** (luz, rega, substrato, poda, propagação, vaso ou chão). **(decidido)**
- Selos/flags: frutífera, bioma, abelhas que usam, aves que comem, tóxica para pets, apta para calçada. **(decidido)**
- "Explorar" com rolagem contínua que prioriza o que a pessoa ainda não viu; favoritos. **(decidido)**
- Toda informação gratuita; receita só por link de afiliado (e cupons de lojas parceiras no futuro). Sem anúncios. **(decidido)**
- **Cada dado de cultivo/fauna cita a fonte** — é o diferencial contra o ChatGPT. **(proposta)**

**Não-objetivos (v1)**
- Identificar planta por foto (PlantNet já faz).
- Restauração florestal em larga escala (o *O que plantar* já faz).
- Rede social, contas de usuário, comentários.
- App nativo — vem depois do site. **(decidido: site primeiro, app como segunda opção)**

**Anti-objetivos (fracasso mesmo que funcione)**
- Afirmar algo errado que cause dano: dizer "não tóxica" sem fonte, recomendar invasora, árvore que quebra calçada.
- Linkar mudas ilegais / arrancadas da natureza ou espécies ameaçadas sem procedência.
- Interface poluída ou técnica demais (latim na frente, filtros confusos).
- Copiar texto ou fotos protegidas (Lorenzi, WikiAves etc.).

## 3. Restrições

- **Sem especialista na equipe (decidido):** todo conhecimento de cultivo/fauna vem de fontes públicas da internet (livros e PDFs abertos, artigos, bases científicas), extraído e **citado**.
- **Equipe e custos (decidido):** o idealizador (desenvolvedor, sem formação em botânica) + Claude. A extração e a curadoria rodam em sessões do Claude Code na conta dele — sem orçamento de API a controlar. Hospedagem já prevista pelo idealizador. Receita de afiliados serve para manter o site, não precisa pagar a construção.
- **Direito autoral (Lei 9.610/98):** fatos podem ser usados com citação; textos, fotos e a organização de bases alheias não. Escrevemos nossas próprias frases.
- **Licença da base:** confirmado no EML oficial do IPT/JBRJ (20/12/2026) que a lista da Flora e Funga do Brasil é **CC-BY 4.0** — uso comercial permitido com atribuição.
- **Fotos:** só licenças compatíveis com uso comercial (CC0, CC-BY, CC-BY-SA), sempre com crédito. iNaturalist tem muitas NC/ND — precisam ser filtradas foto a foto.
- **Venda de mudas (decidido):** não exige RENASEM para aparecer, mas o site **diferencia** quem tem registro. Só aparece vendedor que temos segurança de não ser golpe; na dúvida, não mostra.
- Mobile-first; carregamento rápido em 4G fraco.

## 4. Abordagens consideradas

| | Como é | Trade-off |
|---|---|---|
| A. Guia curado pequeno | ~200 plantas com ficha completa | Qualidade alta, cobertura baixa |
| B. Catálogo completo automático | 35 mil nativas importadas, cuidados vão sendo preenchidos | Cobertura total, maioria das fichas vazia |
| **C. Híbrido (escolhido)** | Importa as 35 mil por trás; explorar, recomendações e filtros mostram **só as curadas**; busca e páginas de espécie cobrem todas | Qualidade onde a pessoa olha, cobertura onde ela pesquisa; mais trabalho técnico inicial |

**Escolhida: C (decidido).** A e B ficam de fora porque A deixa regiões descobertas e B decepciona o público leigo com fichas vazias.

## 5. Como funciona

### 5.1 Dois níveis de planta (proposta)

- **Catálogo (todas as ~35 mil nativas):** nome científico, nomes populares, família, forma de vida, biomas, estados, endêmica?, ameaçada?, foto se houver licença ok. Página própria (boa para Google), com aviso "ficha de cultivo ainda não disponível".
- **Curada ("ficha completa"):** tudo acima + padrão de cultivo + fauna + combinações + links de compra. Só estas aparecem no explorar, nas recomendações por CEP e nos filtros.

### 5.2 Padrão de cultivo (proposta de campos)

Cada campo tem: **valor**, **fontes** (1+), e **confiança** (`confirmado` = 2+ fontes concordam · `uma fonte` · `sem dados`).

| Campo | Valores |
|---|---|
| Luz | sol pleno · meia-sombra · sombra (múltipla escolha) |
| Rega | pouca · média · muita (após estabelecida) |
| Porte | altura máxima adulta (m) + forma de vida (árvore, arvoreta, arbusto, erva, trepadeira, forração, palmeira, bromélia…) |
| Crescimento | lento · médio · rápido |
| Raiz / calçada | apta para calçada (fonte de arborização urbana; raiz não agressiva) · não recomendada · sem dados — o porte decide em que calçada cabe (ver 5.4.2) |
| Vaso ou chão | vaso · chão · ambos (+ tamanho mínimo de vaso quando houver) |
| Solo / substrato | preferências (drenado, úmido, arenoso, argiloso, ácido…) |
| Poda | tolera poda drástica · leve · evitar |
| Propagação | semente (+ tratamento: escarificação etc.) · estaquia · alporquia · divisão · rebrota |
| Floração / frutificação | meses (por região quando possível) |
| Frutífera | fruto comestível para pessoas: sim/não |
| Pets | tóxica (com fonte) · **sem relatos nas fontes consultadas** · sem dados — **nunca** "segura" sem fonte |
| Abelhas | quais grupos/espécies; recurso (néctar, pólen, resina, óleo) quando houver |
| Aves | quais espécies comem o fruto / visitam a flor |
| Borboletas | quando houver dado |
| Vídeos | links do YouTube de referência (poda, plantio) — opcional |

### 5.3 Localização → recomendações (proposta)

1. Pessoa informa **CEP**, **cidade** ou usa **GPS**.
2. CEP → código IBGE (ViaCEP); GPS → município (geocodificação reversa).
3. Município → **estado + biomas** (tabela IBGE de município × bioma; municípios com mais de um bioma mostram todos, com o predominante primeiro).
4. Plantas curadas com ocorrência nativa naquele **estado + bioma** (Flora e Funga do Brasil).
5. Ordenação padrão: **"valor para a fauna"** — quantas abelhas/aves/borboletas a planta sustenta (inspirado no NWF Native Plant Finder) — com filtros por cima.
6. Pessoa pode trocar o bioma manualmente ("mostrar também Cerrado").

v2: refinar com ocorrência real por município (speciesLink/GBIF) e com os dados abertos do *O que plantar*.

### 5.4 Telas da v1 (proposta)

```
[Início]  "Descubra as plantas nativas da sua região"
          [ CEP ou cidade ______ ] [📍 usar localização]
          ↓
[Resultados]  Mata Atlântica · Curitiba-PR       [filtros ▾]
  ┌────────┐ Pitangueira          🍒 🐝 🐦
  │ foto   │ Eugenia uniflora      até 6 m · sol
  └────────┘
  ┌────────┐ Azulzinha            🐝 🦋 🐾⚠
  │ foto   │ Evolvulus glomeratus  forração · sol
  └────────┘ ...
  Filtros: porte · luz · vaso/chão · frutífera · abelhas · aves ·
           seguro p/ pets* · calçada
          ↓
[Ficha]   fotos (com crédito) · nomes · selos
          Como cuidar (padrão) · Quem ela alimenta
          Onde conseguir (links) · Combina com (v2)
          Fontes (lista numerada, cada dado aponta p/ uma)
          [♡ favoritar]

[Explorar]  feed vertical de fotos grandes, prioriza não vistas
[Favoritos] lista salva no aparelho
[Busca]     por nome popular ou científico (todas as 35 mil)
```
*\* "seguro p/ pets" = sem relatos de toxicidade nas fontes; o texto deixa isso claro.*

Sem login na v1: favoritos e "já visto" ficam salvos no próprio aparelho. **(proposta)**

### 5.4.1 Regras de publicação e cobertura (proposta — calls minhas após revisão)

- **Mínimo para uma ficha contar como "curada"** (revisto em 20/12/2026): ≥1 foto com licença ok, bioma/estado da Flora do Brasil e, conforme o tipo de planta:
  - árvore, arbusto, palmeira → luz + porte. A rega por espécie é opcional (árvore no chão costuma viver de chuva depois de pegar); no lugar, o site mostra uma orientação geral com fonte para os primeiros meses após o plantio.
  - trepadeira → luz + "precisa de suporte" (no lugar do porte).
  - cacto/suculenta e erva/forração → luz + rega.
  Demais campos podem ficar "sem dados". Sem foto licenciada, a espécie fica só no catálogo até conseguirmos uma. *(Regra proposta pelo Claude e aceita pelo idealizador.)*
- **Pets** (decidido em 20/12/2026): "sem relatos de toxicidade" quando a espécie não aparece como tóxica nas listas completas da ASPCA **e** do Manual Veterinário MSD, as duas consultadas e citadas. Com uma só, "sem dados". O site nunca diz "segura".
- **Filtros com "sem dados"**: uma planta só aparece num filtro (ex.: "calçada", "seguro p/ pets") se o campo tiver valor com fonte; "sem dados" nunca passa num filtro.
- **Cobertura mínima por bioma no lançamento**: pelo menos ~20 fichas curadas em cada um dos 6 biomas (as ~200 se distribuem com peso maior em Mata Atlântica e Cerrado). Se mesmo assim houver poucos resultados, a lista mostra as curadas e, abaixo, "outras nativas da sua região (ficha em construção)" vindas do catálogo.
- **Trocar de bioma**: permitido, com aviso visível "esta planta não é nativa da sua região"; espécies marcadas como invasoras fora da área natural (Hórus/literatura) não aparecem nesse modo.

### 5.4.2 Calçada: fiação e largura (decidido em 20/12/2026)

Há divergência real: árvores grandes dão mais sombra e conforto na rua, mas a maioria das ruas do Brasil tem fiação aérea. O site não toma partido: segue a regra dos manuais de arborização urbana, em que o porte aceito depende de **ter fio em cima** e da **largura da calçada**. Em vez de um selo único "serve para calçada", o filtro faz duas perguntas — *Tem fio de luz em cima? A calçada é larga?* — e explica o porquê do resultado.

Regra (confirmada em `curadoria/pesquisa/calcada.md`, 12 manuais lidos):

- Calçada com menos de 1,90 m: nenhuma árvore (SP, Rio).
- Com fio, ou calçada com menos de 3 m: só pequeno porte (até 5 m — BH DN 69/2010 e Rio FPJ 003/2025).
- Sem fio, calçada de 3 m a 5 m: até médio porte (até 10 m).
- Sem fio, calçada de 5 m ou mais: grande porte também (Curitiba PMAU 2026, o critério mais cauteloso; Rio e Cemig 2022 já aceitam com 3 m).
- Sempre exige `calcada: apta` com fonte de arborização urbana e porte conhecido.

O site pergunta "tem fio em cima?" e a largura da calçada (em faixas simples: menos de 1,90 m · até 3 m · 3 a 5 m · mais de 5 m). SP e Cemig aceitam árvore grande sob a fiação só com poda de condução por técnico — fora do alcance do público do site, por isso não entra na regra.

### 5.5 Curadoria a partir da internet (proposta)

Como não há especialista, a curadoria é um **processo de pesquisa assistida por IA, com fonte obrigatória e revisão humana leve**:

1. **Escolher a lista inicial (~200 espécies)** cruzando fontes que já são "listas de boas plantas para jardim/fauna": Embrapa *Espécies Arbóreas Brasileiras* (340 árvores), catálogo IMA-SC de nativas paisagísticas, catálogo de arbustivas da Prefeitura de SP, listas Embrapa de pasto meliponícola, manuais de arborização urbana, espécies do *O que plantar*. Priorizar Mata Atlântica e Cerrado (onde mora mais gente) e garantir mistura de portes (árvores, arbustos, forrações, trepadeiras) — jardim não é só árvore.
2. **Montar a biblioteca de fontes**: baixar os PDFs/datasets abertos listados em `pesquisa.md` e registrar cada um (título, autor, ano, link, licença).
3. **Extração**: para cada espécie, um agente de IA lê os trechos relevantes das fontes e preenche o padrão de cultivo **apenas com o que encontrar**, guardando fonte + página/trecho por campo. Campos sem fonte ficam "sem dados".
4. **Checagem automática**: campos com fontes divergentes são marcados para revisão; campos de risco (pets, calçada, invasora/ameaçada) sempre exigem fonte explícita.
5. **Revisão por agente especialista (decidido)**: em vez de depender de aprovação humana, um **segundo agente**, independente do que extraiu, atua como revisor botânico: para cada campo, confere o valor contra o trecho citado da fonte, procura contradições em outras fontes da biblioteca e aprova, corrige ou rebaixa para "sem dados". Campos de risco (pets, calçada, invasora/ameaçada) só passam com citação explícita confirmada pelo revisor. O idealizador olha por cima (amostra de fichas e as marcadas como divergentes), sem ser gargalo.
   - Limite honesto: um agente não é um botânico. Mitigações: fonte citada em todo dado, dois agentes independentes, botão **"reportar erro"** em cada ficha, e — quando possível — parceria com um especialista humano (ex.: criadores de conteúdo/meliponicultores como o do vídeo) para revisar as fichas mais vistas. **(proposta)**
6. **Texto final**: escrito em linguagem simples, com palavras próprias (sem copiar frases das fontes).
7. **Atualização**: o catálogo base (Flora do Brasil) é reimportado periodicamente; fichas curadas mantêm a data da última revisão.

Bases estruturadas que entram direto (sem extração por IA): Flora e Funga do Brasil, IBGE, ATLANTIC-FRUGIVORY (aves), GloBI (abelhas), lista oficial de ameaçadas, Instituto Hórus (invasoras, se a licença permitir).

### 5.6 Monetização (decidido + proposta)

- Links de afiliado (Mercado Livre, Amazon e outros) nas seções "Onde conseguir": **insumos** (substrato, adubo, vaso — sempre disponíveis) e **mudas/sementes** quando houver fornecedor adequado. **(decidido)**
- **Onde conseguir (decidido)**: qualquer loja — Mercado Livre, Amazon, sites próprios de viveiros, outras. Selos na oferta: **"com RENASEM"** quando o registro for verificável, e **"parceiro"** para lojas com cupom/parceria (parceria = confiança verificada pelo idealizador). Até haver parceiros, só listamos vendedores que passam num **checklist anti-golpe** **(proposta)**: CNPJ ativo e conferível; site com tempo de existência e contato real; reputação boa onde houver (ex.: medalha/reputação no Mercado Livre, Reclame Aqui); sem preço absurdamente abaixo do mercado. Não passou → não aparece. Quando não houver oferta confiável, sugerir caminhos alternativos (viveiros próximos via *O que plantar*, redes de sementes, troca/coleta com permissão).
- Cupons com lojas parceiras: futuro. **(decidido)**
- Transparência: aviso discreto de que links podem gerar comissão. **(proposta)**

## 6. Escopo da v1 vs. depois (proposta)

**v1:** busca por CEP/cidade/GPS · resultados com filtros · ficha curada · catálogo completo pesquisável · explorar · favoritos locais · links de afiliado · ~200 fichas curadas.

**v2+:** combinações/"consórcios" por m² e estrato (árvore alta + meia-sombra + forração) **(decidido como ideia)** · recomendar "o que mais plantar" a partir do que a pessoa já tem · kits por cidade/situação (varanda, calçada, sub-bosque) · ocorrência por município · app · vídeos próprios · comunidade enviando fotos · cupons.

## 7. Calls técnicas (proposta, sujeitas a revisão do construtor)

- Site com páginas renderizadas no servidor/estáticas para SEO (ex.: Next.js) hospedado em plano barato; banco relacional (ex.: Postgres/Supabase) para catálogo + fichas.
- Pipeline de dados e curadoria em scripts separados (ex.: Python), rodando sob demanda, gravando no banco.
- Tela interna simples para o idealizador ver fichas divergentes/amostras e o cadastro de vendedores com seus selos.

## 8. Deixado para o construtor

- Stack exata, hospedagem, design visual.
- Modelo de dados detalhado e formato de armazenamento das fontes/citações.
- Escolha do provedor de geocodificação para GPS.
- Algoritmo exato do "explorar" e do ranking "valor para a fauna".
- Ferramentas da extração por IA (modelo, prompts, chunking dos PDFs).
