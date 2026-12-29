# Curadoria

Cada ficha em `fichas/` é um JSON validado por `nativas/ficha.py`. **As regras estão só em [REGRAS.md](../REGRAS.md)**; os textos de `prompts/` dizem apenas como trabalhar.

**Ficha nova**
1. Uma pessoa ou agente pesquisa com `prompts/pesquisa.md` e escreve `fichas/<slug>.json`.
2. Outra, que não viu a pesquisa, revisa com `prompts/revisao.md`.
3. `python scripts/validar_fichas.py` tem de dar `ok`.
4. `python scripts/guardar_fontes.py --ids …` guarda a cópia das fontes novas.

**Completar ou corrigir fichas, em lote**
1. Pesquisa: `prompts/pesquisa.md` (ou `prompts/manuais.md`, para manual de cidade) gera `completar/<lote>.json`.
2. Revisão independente: `prompts/revisao.md` marca cada proposta.
3. `python scripts/aplicar_completar.py <lote>` aplica só o que foi aprovado ou corrigido. O andamento fica em `completar/andamento.md`. O que o lote procurou e não achou ganha a data da busca na ficha.

**Até onde cada fonte foi lida e a fila das próximas fichas:** [fontes-lidas.md](fontes-lidas.md).

**O que ainda falta procurar:** `python scripts/validar_fichas.py --lacunas`. Campo vazio com data de busca não entra nessa lista; quando ele reabre está em [REGRAS.md](../REGRAS.md), parte 2.

**Dado com fonte fraca:** `python scripts/validar_fichas.py --fonte-fraca` lista o que só tem compilação, clube ou imprensa. Achou fonte melhor? Troque por um lote de completar, com `erros_vistos`.

**Nome principal:** `python scripts/conferir_nomes.py --textos …` conta, nos textos do acervo, que nome cada documento dá a cada planta e aponta em `pesquisa/nomes-uso.json` as fichas em que o nome de hoje quase não aparece ou é mais usado para outra. É pista: quem decide lê a fonte.

Outros trabalhos: `prompts/selecao.md` (escolher espécies), `prompts/nomes.md` (nomes e variedades), `prompts/mudas.md` (programas de mudas).

Depois de qualquer mudança em ficha, exporte e teste como em [docs/publicar.md](../docs/publicar.md). Os documentos não vão para o git: `scripts/guardar_fontes.py` baixa cada fonte para uma pasta privada e anota o dia e a impressão digital em `acervo.json`; se a página é só o resumo de um artigo ou tese, guarda o PDF dela. Para ler um PDF, `scripts/pdf_para_texto.py`. Página que é só imagem: `scripts/ler_imagens.py`, só no Mac, que erra número e acento.

## Vigia de fontes (atualização barata)
Pesquisar de novo gasta muitos tokens; descobrir que uma fonte mudou não gasta nenhum. `scripts/vigiar_fontes.py` só faz HTTP (sem modelo de linguagem), lê `vigia.yaml` e compara com `vigia-estado.json` (versionado). Como cada fonte é checada: Flora (versão do recurso no EML do IPT), IBGE (hash do JSON de metadados; ETag/Last-Modified do shapefile de biomas), ASPCA/MSD/Portaria (hash do texto normalizado: sem script, estilo, menu, rodapé, datas e horas; na Portaria, só o texto entre `desde` e `ate`), manuais de calçada em PDF (ETag/Last-Modified; sem eles, hash do arquivo). Fonte que não responde é aviso, não mudança.

`python scripts/vigiar_fontes.py [--gravar] [--links] [--saida relatorio.md]` — código de saída 0 sem mudança, 10 com mudança (com `--links`, também com link quebrado), 1 erro. `--links` confere se as URLs de `site/dados/fontes.json` ainda respondem (centenas de requisições; use de vez em quando).

Ciclo:
1. A Action `vigia.yml` roda toda segunda, de manhã e, se algo mudou, **abre uma issue** com as fontes alteradas e as fichas que as citam (lidas das citações em `fichas/*.json`). Ela não faz commit nem push, e não abre outra issue enquanto houver uma aberta com o rótulo `vigia`. Localmente: `python scripts/vigiar_fontes.py`.
2. Ler a issue e olhar a fonte: mudou de verdade ou só de página? Se mudou, pedir a curadoria **só das fichas afetadas** (como um lote, acima). Fonte sem ficha afetada (IBGE, Flora): regerar `python scripts/construir_catalogo.py` / `scripts/exportar_site.py`. Mudou a Flora ou a tabela do Kew: entre os dois, `python scripts/conferir_endemismo.py --forcar`, que confere quem "só existe no Brasil". Se a mudança for nas malhas do IBGE (estados e municípios do mapa): apagar `data/raw/malhas/*.geojson` e rodar `python scripts/exportar_site.py --so-malhas`, que baixa de novo o que falta, grava a data em `data/raw/malhas/baixado_em.json` e regera `site/dados/malhas/`; depois `--so-versoes` para a data nova aparecer no Sobre.
3. Exportar o site (`python scripts/exportar_site.py`) e juntar as fichas corrigidas.
4. `python scripts/vigiar_fontes.py --gravar` e commitar `vigia-estado.json`, para a próxima semana comparar com o novo estado. Sem isso a issue se repete.
Fonte nova para vigiar: acrescentar em `vigia.yaml` (`fonte:` quando o id citado nas fichas for outro) e rodar com `--gravar`.

## Variedades conhecidas
Campo opcional `variedades` na ficha: `[{nome, nota?, citacoes}]`, cada uma com ao menos uma citação (a validação recusa sem). A ficha do site mostra o quadro "Variedades e tipos conhecidos" só quando o campo existe. Os nomes entram na busca como apelidos da espécie: de cada variedade saem a variedade sozinha e, para **cada nome popular da espécie** (os da ficha e os da Flora do Brasil no catálogo), "<popular> <variedade>". Se a variedade já começa com um desses nomes (ex.: "jabuticaba paulista"), vale como está. Assim "sabara", "jabuticaba sabara" e "jabuticabeira sabara" acham a jabuticabeira, e a linha do resultado diz de qual variedade veio, com a grafia da ficha (`variedade “sabará”`, `variedade “BRS 189”`). No ranking, um apelido de variedade fica atrás dos nomes de verdade no mesmo empate (exato, com ficha), para buscas curtas como "br" não encherem de frutíferas. Efeito colateral: nomes de ficha com acento agora também levam `n` na busca; é só exibição, o casamento não muda. Depois de mexer em variedades, reconstrua o catálogo (`python scripts/construir_catalogo.py`; um catálogo antigo dá erro pedindo isso) e exporte de novo.
