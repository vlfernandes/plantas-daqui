"""Nomes populares em português do iNaturalist para as espécies do catálogo, de forma retomável.

Uso: python scripts/nomes_inat.py [--limite PEDIDOS]
1. Lista as plantas observadas no Brasil (species_counts, 500 por pedido).
2. Pede os nomes em blocos de 30 táxons. No máximo um pedido por segundo.
Grava data/raw/nomes_inat.json = {"taxons": {"<taxon>": "<nome científico>"}, "nomes": {"<taxon>": [nomes]}}.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path

import httpx

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from nativas.fotos import API, _inat_get  # noqa: E402

BRASIL = 6878
VASCULARES = 211194
SAIDA = RAIZ / "data" / "raw" / "nomes_inat.json"


def nomes_em_portugues(taxon: dict) -> list[str]:
    """Os nomes válidos em português, na ordem do iNaturalist, sem repetir."""
    vistos: dict[str, str] = {}
    for n in sorted(taxon.get("names") or [], key=lambda n: n.get("position") or 0):
        nome = (n.get("name") or "").strip()
        if n.get("is_valid") and (n.get("locale") or "").lower().startswith("pt") and nome:
            vistos.setdefault(nome.lower(), nome)
    return list(vistos.values())


def _pedir(url: str) -> dict:
    for espera in (30, 120, None):
        try:
            return _inat_get(url)
        except httpx.HTTPError as erro:
            if espera is None:
                raise
            print(f"{erro}; nova tentativa em {espera}s", flush=True)
            time.sleep(espera)
    raise AssertionError


def _gravar(dados: dict) -> None:
    tmp = SAIDA.with_suffix(".tmp")
    tmp.write_text(json.dumps(dados, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, SAIDA)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--limite", type=int, default=10**9)
    limite = ap.parse_args().limite
    dados = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {"taxons": {}, "nomes": {}}
    if not dados.get("lista_completa"):
        pagina = 1
        while True:
            r = _pedir(f"{API}/observations/species_counts?taxon_id={VASCULARES}&place_id={BRASIL}&per_page=500&page={pagina}")
            dados["taxons"].update({str(x["taxon"]["id"]): x["taxon"]["name"] for x in r["results"]})
            if pagina * 500 >= r["total_results"] or not r["results"]:
                break
            pagina += 1
        dados["lista_completa"] = True
        _gravar(dados)
        print(f"táxons: {len(dados['taxons'])}", flush=True)
    faltam = [t for t in dados["taxons"] if t not in dados["nomes"]]
    for n, i in enumerate(range(0, len(faltam), 30)):
        if n >= limite:
            break
        bloco = faltam[i:i + 30]
        r = _pedir(f"{API}/taxa/{','.join(bloco)}?all_names=true")
        achados = {str(t["id"]): nomes_em_portugues(t) for t in r["results"]}
        dados["nomes"].update({t: achados.get(t, []) for t in bloco})
        if n % 20 == 0:
            _gravar(dados)
            print(f"{len(dados['nomes'])}/{len(dados['taxons'])}", flush=True)
    _gravar(dados)
    print(f"fim: {len(dados['nomes'])} táxons, {sum(map(bool, dados['nomes'].values()))} com nome", flush=True)


if __name__ == "__main__":
    main()
