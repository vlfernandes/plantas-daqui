"""Fotos licenciadas (iNaturalist) para as espécies do catálogo, de forma incremental e retomável.

Uso: python scripts/fotos_catalogo.py [--limite N] [--lote 25]
Grava data/raw/fotos_catalogo.json = {"<id>": Foto | null, ..., "_feitos": [ids]} (lido por exportar_site.py)
e data/raw/fotos_catalogo_em.json = {"atualizado_em": "AAAA-MM-DD"}, o dia da última rodada (a data das fotos
no Sobre; a data do arquivo muda com qualquer cópia, esta não).
"""
from __future__ import annotations

import argparse
import datetime
import json
import os
import sqlite3
import sys
import time
from contextlib import closing
from pathlib import Path
from typing import Callable

import httpx

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from nativas.flora import load_synonyms  # noqa: E402
from nativas.fotos import _inat_get, fotos_licenciadas  # noqa: E402


def _gravar(saida: Path, dados: dict) -> None:
    tmp = saida.with_suffix(saida.suffix + ".tmp")
    tmp.write_text(json.dumps(dados, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, saida)


def meta_path(saida: Path) -> Path:
    """data/raw/fotos_catalogo.json → data/raw/fotos_catalogo_em.json (lido por nativas/versoes.py::data_fotos)."""
    return saida.with_name(saida.stem + "_em.json")


def pendentes(db: Path, feitos: set[int], curadas: set[int]) -> list[tuple[int, str]]:
    """(id, nome) ainda sem foto, com nome popular primeiro; curadas já têm foto na ficha."""
    with closing(sqlite3.connect(str(db))) as con:
        linhas = con.execute("SELECT id, nome, nomes_populares FROM especie ORDER BY id").fetchall()
    util = [(i, n, bool(json.loads(p))) for i, n, p in linhas if i not in feitos and i not in curadas]
    util.sort(key=lambda x: (not x[2], x[0]))
    return [(i, n) for i, n, _ in util]


ESPERAS_ERRO = (30.0, 120.0)  # segundos de espera antes de cada nova tentativa após erro de HTTP/rede


def _com_tentativas(chamada: Callable[[], list], dormir: Callable[[float], None], esperas) -> list:
    """Repete `chamada` em erro de HTTP/rede; depois da última espera, deixa o erro subir."""
    for espera in esperas:
        try:
            return chamada()
        except (httpx.HTTPError, OSError) as e:
            print(f"erro ({e!r}); nova tentativa em {espera:.0f}s", flush=True)
            dormir(espera)
    return chamada()


def processar(db: Path, saida: Path, curadas: set[int], sinonimos: dict[int, list[str]],
              get_json: Callable[[str], dict] = _inat_get, limite: int | None = None, lote: int = 25,
              refazer_sem_foto: bool = False, dormir: Callable[[float], None] = time.sleep,
              esperas=ESPERAS_ERRO, hoje: Callable[[], str] = lambda: datetime.date.today().isoformat(),
              ) -> tuple[int, bool]:
    """Processa até `limite` espécies, gravando a cada `lote` (e ao sair, mesmo por Ctrl-C).

    Erro de HTTP/rede nunca vira "sem foto": após as tentativas, a rodada para e a espécie
    fica fora de `_feitos` (a próxima rodada tenta de novo). Devolve (com foto, rodada completa)."""
    dados = json.loads(saida.read_text(encoding="utf-8")) if saida.exists() else {}
    dados.setdefault("_feitos", [])
    nulos = {int(k) for k, v in dados.items() if not k.startswith("_") and v is None}
    if refazer_sem_foto:
        dados["_feitos"] = [i for i in dados["_feitos"] if i not in nulos]
    fila = pendentes(db, set(dados["_feitos"]), curadas)
    if refazer_sem_foto:
        fila = [(i, n) for i, n in fila if i in nulos]
    if limite is not None:
        fila = fila[:limite]
    com_foto, completa = 0, True
    try:
        for n, (i, nome) in enumerate(fila, 1):
            try:
                fotos = _com_tentativas(
                    lambda: fotos_licenciadas(nome, get_json, maximo=1, sinonimos=sinonimos.get(i, [])),
                    dormir, esperas)
            except (httpx.HTTPError, OSError) as e:
                print(f"parando: {nome} (id {i}) falhou após novas tentativas: {e!r}", flush=True)
                completa = False
                break
            dados[str(i)] = fotos[0].model_dump() if fotos else None
            com_foto += bool(fotos)
            dados["_feitos"].append(i)
            if n % lote == 0:
                _gravar(saida, dados)
                print(f"{n}/{len(fila)} processadas, {com_foto} com foto", flush=True)
    finally:
        _gravar(saida, dados)
        _gravar(meta_path(saida), {"atualizado_em": hoje()})
    return com_foto, completa


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--limite", type=int, default=None)
    ap.add_argument("--lote", type=int, default=25)
    ap.add_argument("--refazer-sem-foto", action="store_true",
                    help="reprocessa só as espécies guardadas como sem foto (null)")
    ap.add_argument("--catalogo", type=Path, default=RAIZ / "data" / "catalogo.sqlite")
    ap.add_argument("--raw", type=Path, default=RAIZ / "data" / "raw")
    ap.add_argument("--curadas", type=Path, default=RAIZ / "site" / "dados" / "curadas.json")
    args = ap.parse_args()
    if not args.curadas.exists():
        print(f"{args.curadas} não existe; rode scripts/exportar_site.py antes.", file=sys.stderr)
        return 1
    curadas = {c["id"] for c in json.loads(args.curadas.read_text(encoding="utf-8"))}
    com_foto, completa = processar(args.catalogo, args.raw / "fotos_catalogo.json", curadas,
                                   load_synonyms(args.raw / "flora"), limite=args.limite, lote=args.lote,
                                   refazer_sem_foto=args.refazer_sem_foto)
    print(f"{com_foto} espécies ganharam foto nesta rodada" + ("" if completa else " (rodada interrompida por erro)"))
    return 0 if completa else 2


if __name__ == "__main__":
    sys.exit(main())
