"""Junta os nomes populares que faltam no catálogo e grava curadoria/nomes-coletados.json.

Uso: python scripts/montar_nomes.py
Fontes, nesta ordem: curadoria/nomes-populares.json (à mão), a própria Flora (nomes dados a sinônimos e
subespécies), o Registro Nacional de Cultivares (data/raw/rnc.csv, exportado de URL_RNC), o WebAmbiente da Embrapa
(curadoria/pesquisa/nomes-webambiente.json, revisado) e o iNaturalist (data/raw/nomes_inat.json, de
scripts/nomes_inat.py).
"""
from __future__ import annotations

import csv
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from nativas.catalogo import carregar_nomes_populares  # noqa: E402
from nativas.flora import load_native_species, load_synonyms  # noqa: E402
from nativas.nomes import juntar, nomes_de_sinonimos  # noqa: E402

RAW = RAIZ / "data" / "raw"
URL_RNC = "https://sistemas.agricultura.gov.br/snpc/cultivarweb/cultivares_registradas.php"
FONTES = {
    "flora": {"titulo": "Flora e Funga do Brasil (sinônimos e subespécies)",
              "url": "https://floradobrasil.jbrj.gov.br/"},
    "rnc": {"titulo": "Registro Nacional de Cultivares, Ministério da Agricultura", "url": URL_RNC},
    "webambiente": {"titulo": "WebAmbiente, Embrapa",
                    "url": "https://www.webambiente.cnptia.embrapa.br/publico/especies.xhtml"},
    "inat": {"titulo": "iNaturalist", "url": "https://www.inaturalist.org/taxa/{taxon}"},
}

# Registros do RNC com nome científico repetido por dois autores: "Calathea insignis E. Morris" é a
# maranta-cascavel (Goeppertia insignis), e não a C. insignis Petersen, sinônimo de C. crotalifera.
# 23611: "Caesalpinia ferrea var. leiostachya" é hoje a Libidibia leiostachya, e não o jucá (L. ferrea).
RNC_FORA = {"13316", "23611"}


def ids_por_nome(especies, sinonimos) -> dict[str, int]:
    """Nome científico (aceito, ou sinônimo de uma espécie só) → id."""
    donos: dict[str, set[int]] = defaultdict(set)
    for i, nomes in sinonimos.items():
        for n in nomes:
            donos[n].add(i)
    return {**{n: next(iter(d)) for n, d in donos.items() if len(d) == 1}, **{e.nome: e.id for e in especies}}


def nomes_do_rnc(path: Path, ids: dict[str, int]) -> dict[int, list[str]]:
    nomes: dict[int, list[str]] = defaultdict(list)
    with path.open(encoding="utf-8-sig", newline="") as f:
        for r in csv.DictReader(f):
            if r.get("Nº REGISTRO") in RNC_FORA:
                continue
            cientifico = r["NOME CIENTÍFICO"] or ""
            if re.search(r"\s[x×X]\s|\bspp?\.", cientifico):  # híbrido ou só gênero
                continue
            primeiro = " ".join(cientifico.split("=")[0].split()[:2])
            if (i := ids.get(primeiro)) is not None:
                nomes[i].extend(n for n in re.split(r"[,;/]", r["NOME COMUM"] or "") if n.strip())
    return nomes


def nomes_do_webambiente(path: Path, ids: dict[str, int]) -> dict[int, list[str]]:
    nomes: dict[int, list[str]] = defaultdict(list)
    for cientifico, lista in json.loads(path.read_text(encoding="utf-8"))["especies"].items():
        if (i := ids.get(cientifico)) is not None:
            nomes[i].extend(lista)
    return nomes


def main() -> None:
    flora = RAW / "flora"
    especies = load_native_species(flora)
    ids = ids_por_nome(especies, load_synonyms(flora))
    a_mao = carregar_nomes_populares(RAIZ / "curadoria" / "nomes-populares.json")
    fontes = dict(FONTES)
    entradas = []
    for n, (nome, d) in enumerate(a_mao.items()):
        fontes[f"mao{n}"] = d["fonte"]
        entradas.append((f"mao{n}", {ids[nome]: d["populares"]}))
    entradas += [("flora", nomes_de_sinonimos(flora)), ("rnc", nomes_do_rnc(RAW / "rnc.csv", ids)),
                 ("webambiente", nomes_do_webambiente(RAIZ / "curadoria" / "pesquisa" / "nomes-webambiente.json", ids))]
    inat = json.loads((RAW / "nomes_inat.json").read_text(encoding="utf-8"))
    por_id: dict[int, list[str]] = defaultdict(list)
    taxon: dict[int, str] = {}
    for t, nomes in inat["nomes"].items():
        i = ids.get(inat["taxons"][t])
        if i is not None and nomes and (i not in taxon):
            por_id[i], taxon[i] = nomes, t
    entradas.append(("inat", por_id))
    especies_nomes = {str(i): {n: (f"inat:{taxon[i]}" if f == "inat" else f) for n, f in d.items()}
                      for i, d in sorted(juntar(especies, entradas).items())}
    (RAIZ / "curadoria" / "nomes-coletados.json").write_text(
        json.dumps({"fontes": fontes, "especies": especies_nomes}, ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
    sem = {e.id for e in especies if not e.nomes_populares}
    print(Counter(f.split(":")[0].rstrip("0123456789") for d in especies_nomes.values() for f in d.values()))
    print(f"{len(especies_nomes)} espécies ganham nome; {sum(int(i) in sem for i in especies_nomes)} não tinham nenhum")


if __name__ == "__main__":
    main()
