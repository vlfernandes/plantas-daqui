# Até onde lemos cada fonte

Situação em 29/12/2026. **Ler uma fonte para fazer uma ficha não esgota a fonte:** quase todas foram abertas só para as plantas que já tinham ficha. Este arquivo diz o que sobrou, para ninguém achar que está tudo feito nem começar do zero.

## O que já está aproveitado por inteiro
| Fonte | O que saiu dela |
|---|---|
| Flora e Funga do Brasil | O catálogo todo: nomes, sinônimos, estados, biomas |
| Lista nacional de ameaçadas (Portaria 1.783/2026) | Todas as espécies, em `pesquisa/ameacadas.csv` |
| Registro Nacional de Cultivares | Todos os nomes populares de nativas |
| World Checklist of Vascular Plants, do Kew | Inteira, versão de 04/06/2026, lida em 29/12/2026, só para saber quem "só existe no Brasil": as 20.316 que a Flora dá como endêmicas foram conferidas, em `pesquisa/endemismo.json`. O resto da tabela (onde cada planta cresce no mundo, forma de vida) não foi usado |
| WebAmbiente, da Embrapa | As 784 espécies: nomes em `pesquisa/nomes-webambiente.json`; sombra, crescimento, porte, flor, fruto e polinização em `pesquisa/webambiente.json` |

## O que está só indexado
`pesquisa/indice-fontes.json` diz, para cada espécie nativa, em que documentos ela aparece, em que páginas e se há pista de luz (`l`) ou de altura (`a`) perto do nome. Entram todas as fontes de que temos cópia. O índice é feito por script e acha o nome, não lê a frase: **dado só entra em ficha depois de alguém abrir a página.**

Os documentos que mais têm planta sem ficha, em ordem:
1. Coletânea do MMA de arborização (Norte, Sudeste, Centro-Oeste, Sul), que é só apoio (REGRAS.md, 7)
2. Plantas do Pantanal (Embrapa, 1994)
3. Plantas para o Futuro (Centro-Oeste, Sul, Norte, Nordeste)
4. Guia de árvores ornamentais do Museu Goeldi
5. Guia de plantas do Cerrado (Embrapa, 2023)
6. Espécies Arbóreas Brasileiras (Embrapa, 5 volumes)
7. Para plantas pequenas: Cores e formas no Bioma Pampa, Jardinagem costeira do Uruguai (2024), Jardins de Cerrado (USP, 2021) e o estudo de campo rupestre em jardins (Xavier, 2024)

Entraram em 29/12/2026 (`fontes.d/documentos-2026-12-29.yaml`) e já foram procurados para todas as fichas que existiam nesse dia, em todos os campos (lotes `docs-01` a `docs-04`): Espécies nativas úteis do Cerrado (Embrapa, 1998), Matas de galeria (Felfili, 2000), Árvores do Xingu e Araguaia (ISA, 2009), Projeto Plantar (UFMG, 2025), paisagismo de Uberlândia (UFU, 2018), guia de espécies e Jardim das Florestas (Apremavi), Pomares da Mata Atlântica (Arboretum), espécies do Noroeste do RS (Embrapa, 2022), espécies do Espírito Santo (TNC/Cedagro, 2022), Fundação Jardim Botânico de Poços de Caldas, sombra em agrofloresta (Santos, 2022), árvores ornamentais do RN (Macedo, 2014) e, de fora do Brasil, 100 árvores do Cerrado (WWF Paraguai, 2025), recarga hídrica (PNUD Costa Rica, 2021), propagação de 120 espécies (ELTI, Panamá, 2012) e o guia dendrológico da Bolívia (BOLFOR, 2003). A luz de Santos, Macedo, ELTI e BOLFOR é de muda ou de mata: não vale para a ficha.

Como foram lidos: Poços de Caldas, Macedo e Arboretum, inteiros; Uberlândia, todas as tabelas de plantas; Embrapa 2022, UFMG, TNC/Cedagro, ISA, Felfili e Cerrado 1998, só as páginas das plantas com ficha; o guia da Apremavi, a Bolívia e o Paraguai, por palavra-chave, e ali algo pode ter escapado. Ficha nova tem de ser procurada neles de novo.

## O que não foi lido
- **Achados e não abertos em 29/12/2026:** a tese do Kinupp sobre plantas comestíveis de Porto Alegre, teses da UFRRJ, Epagri, PUCPRESS e o manual da cidade de São Paulo (184 MB). O site da Flora do IPÊ (flora.ipe.org.br), que tem luz de muitas espécies, está fora do ar.
- **Fontes citadas sem cópia:** o site recusou, estava fora, proíbe robôs ou só mostrou uma página de bloqueio (é o caso do PubMed). O motivo de cada uma está em `acervo.json`, em `sem_copia`. Foram lidas na hora de fazer a ficha, mas não estão no índice.
- **Páginas que são só imagem:** em 29/12/2026, `scripts/ler_imagens.py` tentou todas. O que tinha texto entrou no índice, com a marca `[lido da imagem]`; o resto é foto ou página em branco. Número e acento lidos assim podem estar errados: confira na página do PDF antes de usar.
- **Banco HOSTS** e os outros sites que recusam acesso (REGRAS.md, 13).

## A fila das próximas fichas
`pesquisa/fila-fichas.csv` traz toda espécie sem ficha citada em documento de cultivo, com a coluna `motivo`: pronta para pesquisar, ou o que falta (foto, luz, altura). "Pronta" quer dizer que há onde procurar, não que a ficha vai fechar. Todas já tiveram a foto procurada no iNaturalist em 29/12/2026: "sem foto livre" só muda se alguém publicar uma.

As já escolhidas em todas as fontes estão em `selecao9/especies.yaml`, com o motivo das que não entraram. Ficha que existe mas não aparece no site tem o que falta em `revisao_notas`.

## Para continuar
1. Fonte nova: guarde a cópia (`scripts/guardar_fontes.py`), passe o texto para `<id>.txt` com as páginas marcadas, rode `scripts/ler_imagens.py` se houver página só de imagem e depois `scripts/indice_fontes.py`.
2. Rode `scripts/fila_fichas.py` e escolha pelo começo da fila (`prompts/selecao.md`).
3. Leu uma fonte inteira ou acrescentou uma? Atualize este arquivo, com a data.

Os textos ficam fora do repositório, junto das cópias: `_textos/` na pasta privada do acervo e `curadoria/biblioteca/` na pasta principal.
