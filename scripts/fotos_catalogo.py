"""Fotos licenciadas (iNaturalist) para as espécies do catálogo, de forma incremental e retomável.

Uso: python scripts/fotos_catalogo.py [--limite N] [--lote 25]
Grava data/raw/fotos_catalogo.json = {"<id>": Foto | null, ..., "_feitos": [ids]} (lido por exportar_site.py).
"""
from __future__ import annotations

import argparse
import json
import os
import sqlite3
import sys
from contextlib import closing
from pathlib import Path
from typing import Callable

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from nativas.flora import load_synonyms  # noqa: E402
from nativas.fotos import _inat_get, fotos_licenciadas  # noqa: E402


def _gravar(saida: Path, dados: dict) -> None:
    tmp = saida.with_suffix(saida.suffix + ".tmp")
    tmp.write_text(json.dumps(dados, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, saida)


def pendentes(db: Path, feitos: set[int], curadas: set[int]) -> list[tuple[int, str]]:
    """(id, nome) ainda sem foto, com nome popular primeiro; curadas já têm foto na ficha."""
    with closing(sqlite3.connect(str(db))) as con:
        linhas = con.execute("SELECT id, nome, nomes_populares FROM especie ORDER BY id").fetchall()
    util = [(i, n, bool(json.loads(p))) for i, n, p in linhas if i not in feitos and i not in curadas]
    util.sort(key=lambda x: (not x[2], x[0]))
    return [(i, n) for i, n, _ in util]


def processar(db: Path, saida: Path, curadas: set[int], sinonimos: dict[int, list[str]],
              get_json: Callable[[str], dict] = _inat_get, limite: int | None = None, lote: int = 25) -> int:
    """Processa até `limite` espécies, gravando a cada `lote`. Devolve quantas ganharam foto nesta rodada."""
    dados = json.loads(saida.read_text(encoding="utf-8")) if saida.exists() else {}
    dados.setdefault("_feitos", [])
    fila = pendentes(db, set(dados["_feitos"]), curadas)
    if limite is not None:
        fila = fila[:limite]
    com_foto = 0
    for n, (i, nome) in enumerate(fila, 1):
        fotos = fotos_licenciadas(nome, get_json, maximo=1, sinonimos=sinonimos.get(i, []))
        dados[str(i)] = fotos[0].model_dump() if fotos else None
        com_foto += bool(fotos)
        dados["_feitos"].append(i)
        if n % lote == 0:
            _gravar(saida, dados)
            print(f"{n}/{len(fila)} processadas, {com_foto} com foto", flush=True)
    _gravar(saida, dados)
    return com_foto


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--limite", type=int, default=None)
    ap.add_argument("--lote", type=int, default=25)
    ap.add_argument("--catalogo", type=Path, default=RAIZ / "data" / "catalogo.sqlite")
    ap.add_argument("--raw", type=Path, default=RAIZ / "data" / "raw")
    ap.add_argument("--curadas", type=Path, default=RAIZ / "site" / "dados" / "curadas.json")
    args = ap.parse_args()
    curadas = {c["id"] for c in json.loads(args.curadas.read_text(encoding="utf-8"))}
    com_foto = processar(args.catalogo, args.raw / "fotos_catalogo.json", curadas,
                         load_synonyms(args.raw / "flora"), limite=args.limite, lote=args.lote)
    print(f"{com_foto} espécies ganharam foto nesta rodada")
    return 0


if __name__ == "__main__":
    sys.exit(main())
