"""Onde cada planta é nativa, segundo o World Checklist of Vascular Plants (WCVP), do Kew (licença CC BY 3.0).

Lê o DwC-A de https://sftp.kew.org/pub/data-repositories/WCVP/. Os nomes de coluna do Kew têm erro de digitação
("scientfiicname"), por isso as colunas vão pela posição.
"""
from __future__ import annotations

import csv
import re
import unicodedata
from collections import defaultdict
from difflib import SequenceMatcher
from pathlib import Path
from typing import NamedTuple

ID, GENERO, NOME, AUTOR, NIVEL, SITUACAO, ACEITO = 0, 2, 5, 6, 7, 8, 9
PARECIDO = 0.8  # "glazioui" e "glaziovii"


class Registro(NamedTuple):
    id: str
    nome: str
    autor: str
    situacao: str
    aceito: str


def _linhas(arquivo: Path):
    with arquivo.open(encoding="utf-8", newline="") as f:
        linhas = csv.reader(f, delimiter="|", quoting=csv.QUOTE_NONE)
        next(linhas)
        yield from linhas


def _letras(autor: str) -> str:
    return re.sub(r"[^a-z]", "", unicodedata.normalize("NFKD", autor).encode("ascii", "ignore").decode().lower())


class Kew:
    def __init__(self, por_nome: dict[str, list[Registro]], por_genero: dict[str, list[Registro]],
                 lugares: dict[str, set[str]]):
        self.por_nome, self.por_genero, self.lugares = por_nome, por_genero, lugares

    @classmethod
    def ler(cls, pasta: Path, generos: set[str]) -> Kew:
        """Só as espécies dos gêneros pedidos. Lugar introduzido fica de fora; o duvidoso entra."""
        por_nome, por_genero, lugares = defaultdict(list), defaultdict(list), defaultdict(set)
        for x in _linhas(Path(pasta) / "wcvp_taxon.csv"):
            if x[NIVEL] == "Species" and x[GENERO] in generos:
                r = Registro(x[ID], x[NOME], _letras(x[AUTOR]), x[SITUACAO], x[ACEITO])
                por_nome[r.nome].append(r)
                por_genero[x[GENERO]].append(r)
        for id_, lugar, como, *_ in _linhas(Path(pasta) / "wcvp_distribution.csv"):
            if como != "introduced":
                lugares[id_].add(lugar)
        return cls(dict(por_nome), dict(por_genero), dict(lugares))

    def _outra_grafia(self, nome: str, autor: str, outras: set[str]) -> list[Registro]:
        genero, epiteto = nome.split()[:2]
        parecidos = [(SequenceMatcher(None, epiteto, r.nome.split()[1], autojunk=False).ratio(), r)
                     for r in self.por_genero.get(genero, [])
                     if r.autor == autor and len(r.nome.split()) == 2 and r.nome not in outras]
        melhor = max(parecidos, default=(0, None), key=lambda x: x[0])
        return [melhor[1]] if melhor[0] >= PARECIDO else []

    def fora_do_brasil(self, nome: str, autor: str, outras: set[str] = frozenset()) -> list[str] | None:
        """Lugares de fora onde a planta é nativa ([] = só no Brasil); None se o Kew não responde.

        `outras` são os nomes de outras plantas da Flora: uma delas nunca passa por outra grafia desta.
        """
        autor = _letras(autor)
        achados = self.por_nome.get(nome) or self._outra_grafia(nome, autor, outras)
        achados = ([r for r in achados if r.autor == autor] or [r for r in achados if r.situacao == "Accepted"] or achados)
        lugares = {x for r in achados for x in self.lugares.get(r.aceito or r.id, ())}
        return sorted(x for x in lugares if not x.startswith("Brazil")) if lugares else None
