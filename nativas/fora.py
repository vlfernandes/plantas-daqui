"""Espécies que a Flora lista como nativas, mas outra fonte diz que são de fora (curadoria/fora-do-catalogo.json)."""
from __future__ import annotations

import json
from pathlib import Path

from nativas.flora import Especie


def carregar_fora(path: Path) -> dict[int, dict]:
    """{id: {nome, motivo, fonte {titulo, url}}}."""
    dados = {int(i): e for i, e in json.loads(Path(path).read_text(encoding="utf-8")).items()}
    for i, e in dados.items():
        if not e.get("motivo"):
            raise ValueError(f"fora do catálogo sem motivo: {i}")
        if not (e["fonte"].get("titulo") and e["fonte"].get("url", "").startswith("http")):
            raise ValueError(f"fora do catálogo sem fonte: {i}")
    return dados


def tirar_de_fora(especies: list[Especie], fora: dict[int, dict]) -> list[Especie]:
    """Tira as espécies da lista. O nome tem de bater: id trocado é erro."""
    por_id = {e.id: e.nome for e in especies}
    for i, x in fora.items():
        if por_id.get(i) != x["nome"]:
            raise ValueError(f"fora-do-catalogo: {i} não é {x['nome']} no catálogo")
    return [e for e in especies if e.id not in fora]
