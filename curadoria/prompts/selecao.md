# Agente de SELEÇÃO — candidatas para novas fichas (rodada 3)

O site Plantas Daqui mostra plantas nativas do Brasil para quem quer plantar em casa: quintal, varanda, vaso, calçada. Quem usa é gente leiga (a "avó" tem de entender). Já existem 191 fichas, listadas em `curadoria/selecao3/ja-feitas.tsv`. Sua tarefa é propor as **próximas** espécies a ganhar ficha, num recorte que vem na sua mensagem (um bioma, ou um tema).

Raiz do projeto: o diretório que contém `nativas/`, `curadoria/` e `scripts/` (o caminho vem na mensagem). Use `.venv/bin/python`. Não faça git commit. Não edite nada fora do seu arquivo de saída e da sua pasta de temporários.

## O que faz uma boa candidata
Em ordem de peso:
1. **Dá para plantar**: é cultivada, tem muda à venda em viveiros ou é produzida por viveiros públicos/institucionais. Espécie rara, que ninguém vende, fica de fora.
2. **Serve para alguma coisa que a pessoa quer**: fruta, sombra, flor bonita, atrair abelhas/aves/borboletas, cerca viva, forração, vaso/varanda, calçada.
3. **Tem fonte confiável** para virar ficha: Embrapa, universidades, manuais municipais de arborização, Plantas para o Futuro (MMA), livros/guias institucionais. Veja `curadoria/pesquisa/biblioteca.md` e procure na biblioteca local (`grep -il "<epíteto>" curadoria/biblioteca/*.txt`). Uma candidata sem nenhuma fonte de cultivo provavelmente vai virar ficha "não curada": evite.
4. **Variedade de tipos**: o site tem muita árvore (90) e pouca forração, erva florida, trepadeira, arbusto de cerca viva e planta de vaso. Puxe para esses tipos quando houver boas opções.

Nunca: espécie exótica ou invasora no Brasil, espécie já em `ja-feitas.tsv` (confira pelo id e pelo nome), sinônimo de uma já feita.

## Conferir no catálogo (obrigatório para cada candidata)
O id e o nome têm de ser os do catálogo (Flora e Funga do Brasil, nome aceito):
```
.venv/bin/python -c "from nativas.catalogo import buscar_por_nome; [print(e.id, e.nome, e.biomas, e.formas_vida) for e in buscar_por_nome('data/catalogo.sqlite', 'NOME')]"
.venv/bin/python -c "from nativas.catalogo import get_especie; print(get_especie('data/catalogo.sqlite', ID))"
```
Se a busca devolver o nome aceito diferente do que você procurou (sinônimo), use o aceito. O bioma do seu arquivo precisa constar nos biomas do catálogo para aquela espécie; se a fonte diz que ocorre no bioma mas o catálogo não, anote em `porque` e ponha no arquivo do bioma em que o catálogo concorda (ou deixe de fora).

## Saída
Um YAML em `curadoria/selecao3/<arquivo>.yaml` (o nome vem na mensagem), com as candidatas **em ordem de prioridade** (a primeira é a que mais vale fazer):
```yaml
bioma: Pantanal            # no arquivo de tema (calçada etc.), deixe "bioma: tema" e ponha bioma em cada candidata
candidatas:
  - id: 12345
    nome: Genus species    # exatamente o nome do catálogo
    nome_popular: nome mais usado
    tipo: arvore           # arvore | arbusto | erva | palmeira | trepadeira | cacto_suculenta
    bioma: Pantanal        # só no arquivo de tema; um bioma do catálogo da espécie
    porte: pequeno         # pequeno | medio | grande (só árvore/palmeira)
    motivos: [frutifera, abelhas, aves, borboletas, sombra, ornamental, calcada, vaso, forracao, cerca_viva]
    porque: "uma frase simples: por que alguém plantaria"
    alerta: ""             # espinhos, toxicidade, raiz agressiva... se souber
    fontes:                # pistas para quem vai escrever a ficha
      - {fonte_id: id-de-fontes.yaml, local: "p. 12"}
      - {url: "https://...", titulo: "título", local: "seção"}
```
Quantidade: a que vier na mensagem. Use temporários só em `<scratchpad>/<arquivo>/` (o caminho vem na mensagem).

## Resposta final (curta)
Quantas candidatas, quantas por tipo, e quaisquer avisos (espécies importantes do recorte que você deixou de fora por falta de fonte, conflito de bioma no catálogo etc.).
