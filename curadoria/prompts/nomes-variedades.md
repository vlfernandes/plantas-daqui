# Agente de NOMES e VARIEDADES

Para cada espécie do seu lote, ache (1) os outros nomes populares usados no Brasil e (2) as variedades, cultivares ou tipos conhecidos. O site é para leigos: a pessoa procura pelo nome que ouviu na feira, no viveiro ou em casa. **Só entra o que uma fonte diz para esta espécie. Nunca de memória.**

Raiz do projeto: o diretório com `nativas/`, `curadoria/` e `scripts/`.

## Entrada
`curadoria/pesquisa/nomes-variedades/lote-NN.json`: por espécie, `slug`, `cientifico`, `popular`, `nomes` (já no site), `sinonimos`, `variedades` (já na ficha) e `rnc` (como aparece no Registro Nacional de Cultivares; indica que há cultivar ou material registrado, mas não diz o nome dela).

## Onde procurar
1. A biblioteca local (`biblioteca/*.txt`, no caminho que o pedido informar; páginas marcadas por `=== página N ===`): `grep -n -i "<gênero> <epíteto>"`, também pelos sinônimos. Os livros "Plantas para o Futuro" e "Espécies Arbóreas" têm um parágrafo de nomes populares por espécie.
2. Web: Embrapa, universidades, institutos, órgãos públicos, artigos. Para variedades, use também: MAPA, IAC, Epagri, IPA, IDR-Paraná, extensões universitárias de fora e registros de cultivares (RHS, ICRA das bromélias, sociedades de orquídeas), que valem para ornamentais. Loja, blog, fórum, IA e Wikipédia não são fonte: servem só de pista.
3. Não tente passar por captcha nem por login.

## Nomes: o que entra
- Em português, usados no Brasil, atribuídos pela fonte a esta espécie ou a um sinônimo dela. Grafia de hoje, em minúsculas, com hífens (`grama-são-carlos`).
- Fora: nomes que já estão em `nomes` (mesmo mudando só acento, hífen ou plural), nomes em outra língua, erro de OCR, nome só do gênero ("ingá" para todo Inga) quando a fonte não o dá à espécie.
- Se o nome é mais conhecido como de outra planta, entra, com isso em `obs`.

## Variedades: o que entra
- Cultivar, tipo ou forma de cultivo com nome próprio. Subespécie ou variedade botânica só se for vendida ou conhecida por esse nome.
- Híbrido vendido com o nome da planta entra se a fonte disser do que ele é feito; diga isso na nota.
- Sem limite por espécie, mas prefira as que alguém acha para comprar ou plantar no Brasil; com mais de 12, escolha as 12 mais citadas.
- `nota`: uma frase simples, com suas palavras, só com o que a fonte diz.
- Não achar é resposta normal: ponha em `sem_variedades` onde procurou.

## Saída: `curadoria/pesquisa/nomes-variedades/lote-NN-achados.json`
```json
{"especies": {"<slug>": {
   "nomes": [{"nome": "...", "citacoes": [{"fonte_id": "...", "local": "p. 123"}], "obs": "opcional"}],
   "variedades": [{"nome": "...", "nota": "...", "citacoes": [{"fonte_id": "...", "local": "p. 4"}]}],
   "sem_variedades": "onde procurei, se não achei"}},
 "fontes_novas": [{"id": "...", "titulo": "...", "autor": "...", "ano": 2020, "url": "https://...", "licenca": "..."}]}
```
- Toda espécie do lote aparece. `local` = página do PDF (o marcador da biblioteca) ou seção.
- Reaproveite o id se a URL já estiver em `curadoria/fontes.yaml`. Fonte nova: id curto em kebab-case. Só ponha fonte que você abriu e leu; resumo de buscador não basta. Sem saber a licença: `direitos reservados (fatos citados)`.
- Não edite nenhum outro arquivo do projeto e não rode comandos do git. Grave o arquivo aos poucos, para não perder trabalho.
