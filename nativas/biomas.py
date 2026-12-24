"""Biomas que a Flora não informa, vindos de outra fonte (curadoria/biomas-extra.json)."""
from __future__ import annotations

import json
from dataclasses import replace
from pathlib import Path

from nativas.flora import Especie

BIOMAS = {"Amazônia", "Caatinga", "Cerrado", "Mata Atlântica", "Pampa", "Pantanal"}


def carregar_biomas_extra(path: Path) -> dict[int, dict]:
    """{id: {nome, biomas, fonte {titulo, url}, evidencia, calculado?}}. `calculado`: saiu do lugar das coletas de
    herbário, não de um texto que diga o bioma."""
    dados = {int(i): e for i, e in json.loads(Path(path).read_text(encoding="utf-8")).items()}
    for i, e in dados.items():
        if not e["biomas"] or not set(e["biomas"]) <= BIOMAS:
            raise ValueError(f"bioma desconhecido em {i}: {e['biomas']}")
        if not (e["fonte"].get("titulo") and e["fonte"].get("url", "").startswith("http")):
            raise ValueError(f"bioma sem fonte em {i}")
    return dados


def aplicar_biomas_extra(especies: list[Especie], extra: dict[int, dict]) -> list[Especie]:
    """Soma os biomas da outra fonte aos da Flora. O nome tem de bater: id trocado é erro."""
    por_id = {e.id: e for e in especies}
    for i, x in extra.items():
        if i not in por_id or por_id[i].nome != x["nome"]:
            raise ValueError(f"biomas-extra: {i} não é {x['nome']} no catálogo")
    return [replace(e, biomas=tuple(sorted({*e.biomas, *extra[e.id]["biomas"]}))) if e.id in extra else e
            for e in especies]


def fontes_de_bioma(extra: dict[int, dict]) -> dict[str, dict]:
    """O que o site mostra: {id: {titulo, url, biomas, calculado}}."""
    return {str(i): {**e["fonte"], "biomas": sorted(e["biomas"]), "calculado": bool(e.get("calculado"))}
            for i, e in sorted(extra.items())}
