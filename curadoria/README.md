# Curadoria

Cada ficha em `fichas/` é um JSON validado por `nativas/ficha.py`. Todo dado tem fonte (`fontes.yaml`).

Ciclo para uma espécie:

1. Preparar (uma vez): `python scripts/construir_catalogo.py` e `python scripts/pdf_para_texto.py` (os PDFs de `biblioteca/` não vão para o git — baixe-os pelas URLs de `fontes.yaml`).
2. **Extração**: um agente novo recebe `prompts/extracao.md` + espécie → escreve `fichas/<slug>.json`.
3. **Revisão**: outro agente novo, que não viu a extração, recebe `prompts/revisao.md` + a ficha → confere cada dado na fonte e corrige.
4. `python scripts/validar_fichas.py` → precisa sair `ok`.
5. Commit da ficha (e de fontes novas em `fontes.yaml`). Fichas com `DIVERGENTE:` nas notas → o mantenedor dá uma olhada.

## Vigia de fontes (atualização barata)
Pesquisar de novo gasta muitos tokens; descobrir que uma fonte mudou não gasta nenhum. `scripts/vigiar_fontes.py` só faz HTTP (sem modelo de linguagem), lê `vigia.yaml` e compara com `vigia-estado.json` (versionado). Como cada fonte é checada: Flora (versão do recurso no EML do IPT), IBGE (hash do JSON de metadados; ETag/Last-Modified do shapefile de biomas), ASPCA/MSD/Portaria (hash do texto normalizado: sem script, estilo, menu, rodapé, datas e horas), manuais de calçada em PDF (ETag/Last-Modified; sem eles, hash do arquivo). Fonte que não responde é aviso, não mudança.

`python scripts/vigiar_fontes.py [--gravar] [--links] [--saida relatorio.md]` — código de saída 0 sem mudança, 10 com mudança (com `--links`, também com link quebrado), 1 erro. `--links` confere se as URLs de `site/dados/fontes.json` ainda respondem (centenas de requisições; use de vez em quando).

Ciclo:
1. A Action `vigia.yml` roda toda segunda (9h de Brasília) e, se algo mudou, **abre uma issue** com as fontes alteradas e as fichas que as citam (lidas das citações em `fichas/*.json`). Ela não faz commit nem push, e não abre outra issue enquanto houver uma aberta com o rótulo `vigia`. Localmente: `python scripts/vigiar_fontes.py`.
2. Ler a issue e olhar a fonte: mudou de verdade ou só de página? Se mudou, pedir a curadoria **só das fichas afetadas** (passos 2 a 4 acima, com o prompt de revisão apontando a fonte). Fonte sem ficha afetada (IBGE, Flora): regerar `python scripts/construir_catalogo.py` / `scripts/exportar_site.py`. Se a mudança for nas malhas do IBGE (estados e municípios do mapa): apagar `data/raw/malhas/*.geojson` e rodar `python scripts/exportar_site.py --so-malhas`, que baixa de novo o que falta, grava a data em `data/raw/malhas/baixado_em.json` e regera `site/dados/malhas/`; depois `--so-versoes` para a data nova aparecer no Sobre.
3. Exportar o site (`python scripts/exportar_site.py`) e juntar as fichas corrigidas.
4. `python scripts/vigiar_fontes.py --gravar` e commitar `vigia-estado.json`, para a próxima semana comparar com o novo estado. Sem isso a issue se repete.
Fonte nova para vigiar: acrescentar em `vigia.yaml` (`fonte:` quando o id citado nas fichas for outro) e rodar com `--gravar`.

## Variedades conhecidas
Campo opcional `variedades` na ficha: `[{nome, nota?, citacoes}]`, cada uma com ao menos uma citação (a validação recusa sem). A ficha do site mostra o quadro "Variedades e tipos conhecidos" só quando o campo existe. Os nomes entram na busca como apelidos da espécie: de cada variedade saem a variedade sozinha e, para **cada nome popular da espécie** (os da ficha e os da Flora do Brasil no catálogo), "<popular> <variedade>". Se a variedade já começa com um desses nomes (ex.: "jabuticaba paulista"), vale como está. Assim "sabara", "jabuticaba sabara" e "jabuticabeira sabara" acham a jabuticabeira, e a linha do resultado diz de qual variedade veio, com a grafia da ficha (`variedade “sabará”`, `variedade “BRS 189”`). No ranking, um apelido de variedade fica atrás dos nomes de verdade no mesmo empate (exato, com ficha), para buscas curtas como "br" não encherem de frutíferas. Efeito colateral: nomes de ficha com acento agora também levam `n` na busca; é só exibição, o casamento não muda. Depois de mexer em variedades, reconstrua o catálogo (`python scripts/construir_catalogo.py`; um catálogo antigo dá erro pedindo isso) e exporte de novo. Instruções de pesquisa: `prompts/extracao.md` e `prompts/revisao.md`.
