"""Municípios e biomas do IBGE (Biomas do Brasil 1:250.000)."""
from __future__ import annotations

import csv
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

# Código IBGE da UF = 2 primeiros dígitos do geocódigo do município.
UF_POR_CODIGO = {
    11: "RO", 12: "AC", 13: "AM", 14: "RR", 15: "PA", 16: "AP", 17: "TO",
    21: "MA", 22: "PI", 23: "CE", 24: "RN", 25: "PB", 26: "PE", 27: "AL", 28: "SE", 29: "BA",
    31: "MG", 32: "ES", 33: "RJ", 35: "SP", 41: "PR", 42: "SC", 43: "RS",
    50: "MS", 51: "MT", 52: "GO", 53: "DF",
}


@dataclass(frozen=True)
class Municipio:
    geocodigo: int
    nome: str
    uf: str
    biomas: tuple[str, ...]


def combinar_biomas(
    linhas_lista: Iterable[tuple[int, str, str]],
    linhas_predominante: Iterable[tuple[int, str, str, str]],
) -> dict[int, Municipio]:
    todos: dict[int, set[str]] = defaultdict(set)
    nomes: dict[int, str] = {}
    for geo, nome, bioma in linhas_lista:
        todos[int(geo)].add(bioma)
        nomes.setdefault(int(geo), nome)

    predominante: dict[int, tuple[str, str, str]] = {}
    for geo, nome, uf, bioma in linhas_predominante:
        predominante[int(geo)] = (nome, uf, bioma)

    resultado: dict[int, Municipio] = {}
    for geo in set(todos) | set(predominante):
        if geo in predominante:
            nome, uf, pred = predominante[geo]
        else:  # só na lista antiga: nome em caixa alta, UF pelo código
            nome, uf, pred = nomes[geo].title(), UF_POR_CODIGO[geo // 100000], None
        outros = sorted(todos[geo] - {pred})
        biomas = ((pred,) if pred else ()) + tuple(outros)
        resultado[geo] = Municipio(geo, nome, uf, biomas)
    return resultado


def load_municipios(xls_path: Path, csv_path: Path) -> dict[int, Municipio]:
    import xlrd

    folha = xlrd.open_workbook(str(xls_path)).sheet_by_index(0)
    lista = [
        (int(folha.cell_value(r, 0)), folha.cell_value(r, 1), folha.cell_value(r, 2))
        for r in range(1, folha.nrows)
    ]
    return combinar_biomas(lista, ler_predominante(csv_path))


def ler_predominante(csv_path: Path) -> list[tuple[int, str, str, str]]:
    """Lê o CSV de bioma predominante; ignora cabeçalho e o rodapé de documentação."""
    with Path(csv_path).open(encoding="utf-8-sig", newline="") as f:
        return [
            (int(linha[0]), linha[1], linha[2], linha[3])
            for linha in csv.reader(f, delimiter=";")
            if len(linha) >= 4 and linha[0].isdigit()
        ]
