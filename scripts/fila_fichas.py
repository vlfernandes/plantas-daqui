"""Fila das próximas fichas: toda espécie citada numa fonte de cultivo, sem ficha, e o que falta para ela.

Junta o índice das fontes (scripts/indice_fontes.py), o WebAmbiente, as bases de jardim, as fotos já procuradas
(scripts/fotos_catalogo.py), o Registro Nacional de Cultivares e as buscas do Google sem ficha.
Uso: python scripts/fila_fichas.py      Grava curadoria/pesquisa/fila-fichas.csv.
"""
from __future__ import annotations

import csv
import json
import sqlite3
import sys
from collections import Counter
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from nativas.flora import load_synonyms  # noqa: E402
from scripts.indice_fontes import carregar_catalogo, nomes_da_flora  # noqa: E402

PESQUISA = RAIZ / "curadoria" / "pesquisa"
RAW = RAIZ / "data" / "raw"
SAIDA = PESQUISA / "fila-fichas.csv"
# Documentos que falam de plantar ou de usar em rua e jardim; os outros só confirmam que a planta existe.
CULTIVO = frozenset("""
arvores-em-pastagens-guia-arbopasto-embrapa-2012 campo-grande-manual-arborizacao-2025 curitiba-pmau-2026
embrapa-arboreas-v1 embrapa-arboreas-v2 embrapa-arboreas-v3 embrapa-arboreas-v4 embrapa-arboreas-v5
embrapa-arca-noe-frutas-nativas embrapa-cortinamento-etes-2017 embrapa-doc463-cortinamento-pampa embrapa-guia-mudas
embrapa-ornamentais-caatinga embrapa-pampa-gramineas embrapa-pampa-ornamentais embrapa-recomposicao-cerrado-2023
embrapa-trepadeiras-cerrado embrapa-viveiro-cerrado-2016 embu-das-artes-manual-arborizacao-2021
esalq-2024-plantas-aquaticas-ensino fao-1986-frutiferas-florestais-america-latina fortaleza-manual-arborizacao-2020
fzb-rs-tabela-aplicacao-arvores goeldi-guia-arvores-ornamentais-2024 icmbio-germinacao-100 ifs-arborizacao-urbana-2016
inea-2023-exoticas-ilha-grande itapeva-manual-arborizacao-poda-2017 jardinagem-costeira-uruguai-2024
joinville-pma-anexos jundiai-manual-arborizacao limeira-cartilha-arborizacao maraba-especies-arborizacao-2025
pena-2020-especies-saf-cerrado plantas-futuro-centro-oeste plantas-futuro-nordeste plantas-futuro-norte
plantas-futuro-sul santa-maria-rs-cartilhas-arborizacao shanley-frutiferas-amazonia
simposio-flora-nativa-uruguai-2022 sp-arborizacao sp-arbustivas sp-curso-orquideas-2012
suzano-diretrizes-compensacao tnc-guia-alto-teles-pires-2016 uern-caatinga-mudas ufsc-restinga-ornamentais
usp-jardins-de-cerrado-2021 xavier-2024-campo-rupestre-jardins
apremavi-guia-de-especies apremavi-jardim-das-florestas-2007 arboretum-pomares-mata-atlantica
embrapa-cerrado-especies-uteis-1998 embrapa-doc525-noroeste-rs-2022 embrapa-felfili-2000-matas-de-galeria
fjbpc-dicas-de-plantio isa-arvores-xingu-araguaia-2009 pnud-cr-recarga-2021 pnud-cr-recarga-pila-2021
tnc-cedagro-especies-es-2022 ufmg-projeto-plantar-2025 ufu-niemeyer-2018-paisagismo wwf-py-100-arboles-cerrado-2025
""".split())
COLUNAS = ["id", "nome", "popular", "forma", "biomas", "fontes", "luz", "altura", "foto", "registro_de_muda",
           "buscas", "motivo"]


# A Flora diz nativa e fonte séria diz introduzida (REGRAS.md, 10). I. cairica: Kew e Wood e outros, 2020 (PhytoKeys
# 143). I. quamoclit: barrada na rodada 7 (curadoria/lotes/noite-andamento.md).
ORIGEM_EM_DUVIDA = frozenset({"Ipomoea cairica", "Ipomoea quamoclit"})


def motivo(linha: dict) -> str:
    if linha.get("nome") in ORIGEM_EM_DUVIDA:
        return "origem em dúvida"
    if linha["foto"] == "não procurada":
        return "foto ainda não procurada"
    if linha["foto"] == "não":
        return "sem foto livre"
    if not linha["luz"]:
        return "nenhuma fonte lida fala da luz"
    if not linha["altura"] and linha["forma"] != "Erva":
        return "nenhuma fonte lida dá a altura"
    return "pronta para pesquisar"


def main() -> int:
    catalogo = carregar_catalogo(RAIZ / "site" / "dados" / "catalogo")
    por_nome = {e["cientifico"]: e for e in catalogo}
    ids = nomes_da_flora(catalogo, load_synonyms(RAW / "flora"))
    indice = json.loads((PESQUISA / "indice-fontes.json").read_text(encoding="utf-8"))["especies"]
    web = {}
    for e in json.loads((PESQUISA / "webambiente.json").read_text(encoding="utf-8"))["especies"].values():
        if e.get("aceito"):
            web.setdefault(e["aceito"], e)
    jardim = json.loads((PESQUISA / "luz-bases-jardim.json").read_text(encoding="utf-8"))["especies"]
    com_ficha = {json.loads(p.read_text(encoding="utf-8"))["especie_id"] for p in (RAIZ / "curadoria/fichas").glob("*.json")}
    fotos = json.loads((RAW / "fotos_catalogo.json").read_text(encoding="utf-8"))
    procuradas = set(fotos["_feitos"])
    with (RAW / "rnc.csv").open(encoding="utf-8-sig") as f:
        cabeca = f.readline()
        f.seek(0)
        rnc = {ids.get(" ".join(r["NOME CIENTÍFICO"].split()[:2]).lower())
               for r in csv.DictReader(f, delimiter=";" if ";" in cabeca else ",")}
    buscas = Counter()
    for b in json.loads((RAIZ / "curadoria/selecao8/buscas-sem-ficha.json").read_text(encoding="utf-8")):
        if b["total_especies"] <= 2:
            for e in b["especies"]:
                buscas[e["id"]] += b["impressoes"]
    with sqlite3.connect(RAIZ / "data" / "catalogo.sqlite") as con:
        formas = {i: "/".join(json.loads(f)) for i, f in con.execute("SELECT id, formas_vida FROM especie")}
    linhas = []
    for nome in sorted(set(indice) | set(web)):
        e = por_nome.get(nome)
        if e is None or e["id"] in com_ficha:
            continue
        onde = {k: v for k, v in indice.get(nome, {}).items() if k in CULTIVO}
        w = web.get(nome)
        paginas = jardim.get(nome, [])
        if not onde and not w:
            continue
        i = e["id"]
        foto = "sim" if e["foto"] or fotos.get(str(i)) else "não" if i in procuradas else "não procurada"
        linha = {"id": i, "nome": nome, "popular": (e["populares"] or [""])[0], "forma": formas.get(i, ""),
                 "biomas": "/".join(e["biomas"]), "fontes": len(onde) + bool(w) + len(paginas),
                 "luz": sum("l" in v[2] for v in onde.values()) + (bool(w) and w.get("sombra") in ("não tolera (pioneira típica)", "tolera em todo o ciclo"))
                 + sum(bool(p["luz"]) and p["base"] != "tropicalforages" for p in paginas),
                 "altura": sum("a" in v[2] for v in onde.values()) + sum(bool(p["altura_m"]) for p in paginas), "foto": foto,
                 "registro_de_muda": "sim" if i in rnc else "", "buscas": buscas[i] or ""}
        linhas.append({**linha, "motivo": motivo(linha)})
    ordem = ["pronta para pesquisar", "foto ainda não procurada", "nenhuma fonte lida dá a altura",
             "nenhuma fonte lida fala da luz", "sem foto livre", "origem em dúvida"]
    linhas.sort(key=lambda x: (ordem.index(x["motivo"]), -x["fontes"], x["nome"]))
    with SAIDA.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, COLUNAS, lineterminator="\n")
        w.writeheader()
        w.writerows(linhas)
    print(len(linhas), "espécies na fila:", dict(Counter(x["motivo"] for x in linhas)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
