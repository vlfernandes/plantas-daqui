"""Leitor da lista Flora e Funga do Brasil (DwC-A, JBRJ, CC-BY 4.0)."""
from __future__ import annotations

import csv
import json
import sys
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

GRUPOS_VASCULARES = ("Angiospermas", "Gimnospermas", "Samambaias e Licófitas")

INFRAESPECIFICOS = ("SUB_ESPECIE", "VARIEDADE", "FORMA")

csv.field_size_limit(sys.maxsize)


@dataclass(frozen=True)
class Especie:
    id: int
    nome: str
    nome_cientifico: str
    familia: str
    grupo: str
    formas_vida: tuple[str, ...]
    estados: tuple[str, ...]
    biomas: tuple[str, ...]
    endemica: bool
    nomes_populares: tuple[str, ...]
    url_flora: str


def _linhas(path: Path):
    with path.open(encoding="utf-8", newline="") as f:
        yield from csv.DictReader(f, delimiter="\t", quoting=csv.QUOTE_NONE)


def _json(texto: str) -> dict:
    texto = (texto or "").strip()
    return json.loads(texto) if texto else {}


def load_native_species(dwca_dir: Path) -> list[Especie]:
    dwca_dir = Path(dwca_dir)

    candidatos: dict[int, dict] = {}
    pai: dict[int, int] = {}  # subespécie, variedade ou forma aceita → espécie
    for r in _linhas(dwca_dir / "taxon.txt"):
        if r["taxonRank"] in INFRAESPECIFICOS and r["taxonomicStatus"] == "NOME_ACEITO" \
                and (r["parentNameUsageID"] or "").isdigit():
            pai[int(r["id"])] = int(r["parentNameUsageID"])
        if r["kingdom"] != "Plantae" or r["taxonRank"] != "ESPECIE" or r["taxonomicStatus"] != "NOME_ACEITO":
            continue
        partes = r["higherClassification"].split(";")
        grupo = partes[1] if len(partes) > 1 else ""
        if grupo not in GRUPOS_VASCULARES:
            continue
        candidatos[int(r["id"])] = {
            "nome": f'{r["genus"]} {r["specificEpithet"]}'.strip(),
            "nome_cientifico": r["scientificName"],
            "familia": r["family"],
            "grupo": grupo,
            "url_flora": r["references"],
        }

    estados: dict[int, list[str]] = defaultdict(list)
    biomas: dict[int, set[str]] = defaultdict(set)
    endemica: dict[int, bool] = defaultdict(bool)
    nativas: set[int] = set()
    biomas_dos_filhos: dict[int, set[str]] = defaultdict(set)
    for r in _linhas(dwca_dir / "distribution.txt"):
        i = int(r["id"])
        if i in pai and r["establishmentMeans"] == "Nativa":
            biomas_dos_filhos[pai[i]].update(_json(r["occurrenceRemarks"]).get("phytogeographicDomain", []))
        if i not in candidatos or r["establishmentMeans"] != "Nativa":
            continue
        nativas.add(i)
        uf = (r["locationID"] or "").removeprefix("BR-")
        if uf and uf not in estados[i]:  # linha sem estado = ocorrência só no nível do país
            estados[i].append(uf)
        obs = _json(r["occurrenceRemarks"])
        biomas[i].update(obs.get("phytogeographicDomain", []))
        if obs.get("endemism") == "Endemica":
            endemica[i] = True

    # A Flora às vezes só dá o bioma nas subespécies e variedades (pata-de-vaca): a espécie fica com a soma delas
    for i in nativas:
        if not biomas[i]:
            biomas[i] = biomas_dos_filhos[i]

    formas: dict[int, tuple[str, ...]] = {}
    for r in _linhas(dwca_dir / "speciesprofile.txt"):
        i = int(r["id"])
        if i in candidatos:
            formas[i] = tuple(_json(r["lifeForm"]).get("lifeForm", []))

    nomes: dict[int, list[str]] = defaultdict(list)
    for r in _linhas(dwca_dir / "vernacularname.txt"):
        i = int(r["id"])
        nome = (r["vernacularName"] or "").strip()
        if i in candidatos and nome and nome not in nomes[i] and _em_portugues(r):
            nomes[i].append(nome)

    return [
        Especie(
            id=i,
            formas_vida=formas.get(i, ()),
            estados=tuple(estados[i]),
            biomas=tuple(sorted(biomas[i])),
            endemica=endemica[i],
            nomes_populares=tuple(nomes[i]),
            **dados,
        )
        for i, dados in candidatos.items()
        if i in nativas
    ]


def _em_portugues(r: dict) -> bool:
    return (r["language"] or "PORTUGUES") == "PORTUGUES"


def load_foreign_vernaculars(dwca_dir: Path) -> dict[int, list[str]]:
    """Nomes que a Flora marca como de outra língua ("Bog Sage", ESPANHOL, KAXINAWA…): servem para achar a planta
    na busca, mas não aparecem como nome dela."""
    nomes: dict[int, list[str]] = defaultdict(list)
    for r in _linhas(Path(dwca_dir) / "vernacularname.txt"):
        nome = (r["vernacularName"] or "").strip()
        if nome and not _em_portugues(r) and nome not in nomes[int(r["id"])]:
            nomes[int(r["id"])].append(nome)
    return dict(nomes)


def _nomes_aceitos(dwca_dir: Path) -> set[str]:
    return {
        f'{r["genus"]} {r["specificEpithet"]}'.strip()
        for r in _linhas(dwca_dir / "taxon.txt")
        if r["taxonRank"] == "ESPECIE" and r["taxonomicStatus"] == "NOME_ACEITO"
    }


def load_synonyms(dwca_dir: Path) -> dict[int, list[str]]:
    """Sinônimos de espécie (sem autor), agrupados pelo id do nome aceito."""
    aceitos = _nomes_aceitos(Path(dwca_dir))
    sinonimos: dict[int, list[str]] = defaultdict(list)
    for r in _linhas(Path(dwca_dir) / "taxon.txt"):
        if r["taxonRank"] != "ESPECIE" or r["taxonomicStatus"] != "SINONIMO":
            continue
        aceito = (r["acceptedNameUsageID"] or "").strip()
        nome = f'{r["genus"]} {r["specificEpithet"]}'.strip()
        if "_" in nome:  # epíteto com sufixo de variedade colado (dado sujo da Flora)
            continue
        if nome in aceitos:  # homônimo: sem o autor, este nome é o de outra espécie
            continue
        if aceito.isdigit() and nome and nome not in sinonimos[int(aceito)]:
            sinonimos[int(aceito)].append(nome)
    return dict(sinonimos)


def load_synonym_vernaculars(dwca_dir: Path) -> dict[int, list[str]]:
    """Nomes populares que a Flora dá a sinônimos (ex.: "jabuticaba" no sinônimo Plinia cauliflora),
    agrupados pelo id do nome aceito a que o sinônimo leva."""
    dwca_dir = Path(dwca_dir)
    aceito_de: dict[int, int] = {}
    for r in _linhas(dwca_dir / "taxon.txt"):
        a = (r["acceptedNameUsageID"] or "").strip()
        if r["taxonRank"] == "ESPECIE" and r["taxonomicStatus"] == "SINONIMO" and a.isdigit():
            aceito_de[int(r["id"])] = int(a)
    nomes: dict[int, list[str]] = defaultdict(list)
    for r in _linhas(dwca_dir / "vernacularname.txt"):
        a = aceito_de.get(int(r["id"]))
        nome = (r["vernacularName"] or "").strip()
        if a is not None and nome and nome not in nomes[a]:
            nomes[a].append(nome)
    return dict(nomes)
