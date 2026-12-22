# Variedades conhecidas das frutíferas: registro consolidado

Pesquisa em dois lotes (extração e revisão por agentes separados, como em `curadoria/README.md`). Detalhe de cada achado, dúvida e decisão do revisor: [lote 1](variedades-lote1.md) e [lote 2](variedades-lote2.md). As propostas aprovadas, que são a fonte do que entrou nas fichas, estão em `variedades-lote1-revisado.json` e `variedades-lote2-revisado.json`.

## O que foi procurado e onde
- 25 frutíferas priorizadas pelo cultivo: jabuticabeira, pitangueira, uvaia, cerejeira-do-rio-grande, araçá, cambuci, grumixama, guabirobeira, goiabeira-serrana, butiazeiro, juçara (lote 1); açaizeiro, pupunheira, cupuaçuzeiro, cajueiro, cacaueiro, guaraná, maracujás, abacaxi, umbuzeiro, mangabeira, bacurizeiro, camu-camu, taperebazeiro (lote 2).
- Fontes: Embrapa (comunicados técnicos, folders, boletins, "Plantas para o Futuro"), CEPLAC/SENAR, Epagri, SciELO. Busca na web, depois leitura do texto dos PDFs e páginas.
- O Registro Nacional de Cultivares (MAPA) é consulta dinâmica e não foi consultado. "Sem variedade" quer dizer "não achei em fonte consultada", não "não existe registro".

## O que entrou (41 variedades em 12 espécies)
jabuticabeira 2 (sabará, pingo de mel), pitangueira 1, araçá 2, goiabeira-serrana 4, açaizeiro 2, cupuaçuzeiro 6, cajueiro 6, cacaueiro 6 (três grupos varietais, comum, catongo e o clone TSH 1188 como porta-enxerto), guaraná 5, maracujá-azedo 4, maracujá-doce 1, abacaxi 6. Máximo de 6 por espécie; as demais cultivares citadas nas fontes ficaram de fora só por esse limite. 12 fontes novas em `fontes.yaml` (as demais citações usam fontes que já existiam).

## Espécies sem variedades
uvaia, cerejeira-do-rio-grande, cambuci, butiazeiro, juçara, guabirobeira (só genótipos ou acessos sem nome), pupunheira (raças primitivas num esquema que não deu para confirmar), umbuzeiro (só clones sem nome; Suprema, Ouro e Princesa são do umbu-cajazeira, outra espécie), mangabeira (só táxons em disputa, não cultivares), bacurizeiro e camu-camu (as fontes dizem que não há cultivares indicadas), taperebazeiro (só bancos de germoplasma).

## Descartado e por quê
- Jabuticabeira "paulista": o artigo só diz que P. cauliflora, sinônimo da espécie na Flora, também se chama assim; é nome popular, não tipo. O próprio artigo diz que "não há variedades, só tipos"; a nota de "sabará" diz isso. "Híbrida" não entra: a fonte não diz o que é.
- Grumixama "roxa" e "amarela": são cor do fruto, e a fonte diz que a definição de variedades em Myrtaceae não é amplamente aceita. A fonte (Moreno 2007) também não foi cadastrada.
- Fontes duplicadas ou substituídas: o capítulo de açaí (já existia), o capítulo de variedades do abacaxi (é do livro já cadastrado) e a notícia da Revista Cultivar, trocada pelo folder da Embrapa Cerrados para o maracujá-doce.
- Pérola do Cerrado (P. setacea) e as ornamentais, que são de outras espécies.

## Ajustes depois da revisão
- Fonte duplicada: `silva-2019-avancos-propagacao-jabuticabeira` era o mesmo artigo (RBF 41(3), doi 10.1590/0100-29452019024) de `silva-2019-propagacao-jabuticabeira`, que já existia e está correta. As citações passaram para o id existente e a entrada nova saiu de `fontes.yaml` e do `-revisado.json`. Ficam 11 fontes novas.
- Grafia dos nomes: códigos e nomes de cultivar seguem a grafia da fonte ("CCP 76", "BRS Pará", "TSH 1188", "Tropicana"); nomes comuns de tipo ou grupo ficam em minúsculas ("sabará", "pingo de mel", "criollo", "comum", "catongo"). Ajustado nas fichas e nos `-revisado.json`.
