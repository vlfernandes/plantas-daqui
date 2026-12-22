# Variedades conhecidas, lote 1

Buscas feitas com WebSearch (consultas em português com nome científico + cultivar/variedade/tipos) e leitura do texto dos PDFs/páginas. O RNC (MAPA, cultivarweb) não pôde ser consultado diretamente (é um sistema de consulta dinâmica, não indexado pela busca); portanto "sem variedade" significa "não achei em fonte consultada", não "não existe registro".

## jabuticabeira (Plinia peruviana) — 3 propostas
- Fonte: Silva et al. 2019, Rev. Bras. Fruticultura 41(3), https://www.scielo.br/j/rbf/a/y6y4BDFnn6MYHQY3wCDNSRw (texto lido). Cita 'Sabará' (tipo de P. jaboticaba, o mais plantado), 'Paulista' (nome de P. cauliflora, também 'açu' e 'ponhema') e 'Pingo de mel' (tipo plantado em Hidrolândia-GO). Diz "não há variedades, só tipos".
- Flora (data/raw/flora/taxon.txt): P. jaboticaba e P. cauliflora são sinônimos de Plinia peruviana. Verificado no arquivo local.
- Não incluí 'açu' e 'ponhema' (mesmo caso do paulista; deixei só o que o pedido citava) e não incluí 'híbrida': o artigo chama de 'Hybrid' um tipo de origem desconhecida, ou seja, não diz o que é.
- Outras fontes vistas, não usadas: https://www.redalyc.org/pdf/3052/305226768016.pdf, https://periodicos.ufpel.edu.br/index.php/CAST/article/view/1266/1054 (não abertas).

## pitangueira (Eugenia uniflora) — 1: tropicana
- Embrapa Clima Temperado (Franzon 2013), https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/976014/1/PitangaFranzon.pdf, p. 3: única cultivar no Brasil, 'Tropicana', lançada pela IPA (NE). Fonte já em fontes.yaml (embrapa-franzon-pitanga-2013). Texto de 2013; não verifiquei se há cultivares registradas depois.

## araca (Psidium cattleyanum) — 2: ya-cy, irapuã
- Plantas para o Futuro, Centro-Oeste (capítulo Araçá, p. 306), https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/1073295/1/regiocentrooeste260720171.pdf (fonte já existente). Confirmado também em https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/928148/1/FOLDERBANCOATIVODEGERMOPLASMADEFRUTEIRASNATIVASDOSULDOBRASIL.pdf e Embrapa Documentos 129 (2004), https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/744946/1/documento129.pdf, p. 102 (não usados como citação).
- Nota: o ficha usa a grafia Psidium cattleyanum; a fonte escreve cattleianum.

## goiabeira-serrana (Feijoa sellowiana) — 4: alcântara, helena, mattos, nonante
- Embrapa BPD 291 (2018), https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1100989/1/BOLETIM291.pdf, introdução: cultivares lançadas pela Epagri. SCS 414-Mattos e SCS 415-Nonante vêm da referência Ducroquet et al. 2008 listada no próprio boletim. Páginas citadas pela numeração impressa (PDF p. 10 = p. 9).
- Epagri (Revista Agropecuária Catarinense, https://publicacoes.epagri.sc.gov.br/RAC/article/download/894/797) bloqueou leitura em texto (fonte codificada); resultado da busca diz SCS 411 Alcântara, SCS 412 Helena. Não usei como citação.

## grumixama (Eugenia brasiliensis) — 2: roxa, amarela (frágil)
- Moreno et al. 2007, Scientia Agricola 64(4), https://scielo.br/j/sa/a/B36FTPrGFpQNQt6xVXnZ9Lv/: "reconhecidas três variedades" por cor do fruto; analisa a roxa e a amarela. A própria fonte diz que a definição de variedades em Myrtaceae não é amplamente aceita. Os nomes ("roxa", "amarela") são descrição de cor, não cultivar; decisão do revisor se entram.

## Sem variedades achadas
- uvaia (Eugenia pyriformis): busca Embrapa/USP; só falam de necessidade de seleção. Sem cultivar.
- cerejeira-do-rio-grande (Eugenia involucrata): Embrapa Documentos 211, BAG de nativas; sem cultivar nomeada.
- cambuci (Campomanesia phaea): só acessos numerados/"variedade A/B" internos em teses; sem nome.
- butiazeiro (Butia odorata): Embrapa descreve variação de cor/tamanho dos frutos, sem tipos nomeados (https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1142916/1/Cap2Pag38.pdf). A "var. rubra" de B. capitata só apareceu na Wikipédia (não aceita como fonte; Flora trata como sinônimo).
- juçara (Euterpe edulis): sem cultivar registrada achada (Embrapa Florestas Doc. 372, teses UFES sobre seleção genômica). 
- guabirobeira (Campomanesia xanthocarpa): genótipos selecionados na Epagri/Lages e "etnovariedades" por cor de casca em dissertação, sem nomes.

## Revisão
Conferido contra o texto das fontes (SciELO, Embrapa PDFs lidos em texto, biblioteca local) e data/raw/flora/taxon.txt. Saída: variedades-lote1-revisado.json. Total: 9 mantidas (5 sem mudança, 4 corrigidas), 3 descartadas.

### Variedades
- jabuticabeira / sabará: FIX. Fonte confirma 'Sabará' como tipo de Plinia jaboticaba, o mais plantado, e nos pomares de Hidrolândia. Nota e local reescritos; acrescentado que o artigo diz "não há variedades, só tipos". Flora conferida: Plinia jaboticaba (10835) é SINONIMO de P. peruviana (37142).
- jabuticabeira / paulista: DROP. O artigo só diz que P. cauliflora (a espécie inteira) também é chamada 'Paulista', 'açu' e 'ponhema': é nome popular/sinônimo da espécie, não variedade ou tipo, e a própria fonte diz que não há variedades. (Flora: P. cauliflora, id 10828, é sinônimo de P. peruviana, nota correta.)
- jabuticabeira / pingo de mel: FIX. Tipo nomeado no artigo; removido "pomar grande" (a fonte fala em pomar comercial com mais de 41 mil árvores) e o local foi corrigido.
- pitangueira / tropicana: KEEP. Franzon 2013, p. 3, texto conferido.
- araca / ya-cy: FIX. Conferido (p. 306 impressa): 15-20 g, película amarela, doce, baixa acidez. Removido "década de 1990", que o trecho não diz; local ampliado.
- araca / irapuã: FIX. Idem; película roxo-avermelhada, mais ácido, adequada a doce em pasta, conferido.
- goiabeira-serrana / alcântara, helena: KEEP. BPD 291 cita as quatro como cultivares lançadas pela Epagri (introdução, p. 8-9).
- goiabeira-serrana / mattos, nonante: KEEP. SCS 414/415 estão nas referências do boletim; 10 a 13 °Brix vem de Ducroquet et al. 2008, citado no boletim.
- grumixama / roxa, amarela: DROP. São descrições de cor do fruto, não cultivares; a fonte diz que a definição de variedades em Myrtaceae "não é amplamente aceita" e que talvez sejam quimiotipos ou até espécies distintas. Não entram no site.

### Fontes novas
- silva-2019-avancos-propagacao-jabuticabeira: KEEP. Título, autores, ano (RBF 41(3)), DOI e URL conferem; CC BY 4.0.
- souza-2018-embrapa-bpd291-goiabeira-serrana: KEEP. Título, autora principal (Rafaela Schmidt de Souza et al.), Embrapa Clima Temperado, nov/2018 conferem; licença "direitos reservados (fatos citados)" ok.
- moreno-2007-oleo-grumixama-variedades-cor: DROP (nenhuma variedade restante). Nota: a licença declarada "CC-BY" estava errada, o site indica CC BY-NC 4.0.
- Fontes existentes (embrapa-franzon-pitanga-2013, plantas-futuro-centro-oeste, flora-brasil): conferidas, ok.
