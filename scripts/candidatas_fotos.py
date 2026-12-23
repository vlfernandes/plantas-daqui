"""Candidatas a foto principal das fichas curadas (nativas.fotos.candidatas_principal).

Grava curadoria/pesquisa/fotos-principais.json: por ficha, a foto principal atual e até 3 candidatas.
A troca na ficha é feita depois de conferir as fotos a olho (a foto tem de mostrar a planta bem).
Uso: .venv/bin/python scripts/candidatas_fotos.py [slug ...]   (sem slugs: todas as que faltam)
Faz centenas de consultas ao iNaturalist: não rode junto com lotes de curadoria.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from nativas.flora import load_synonyms  # noqa: E402
from nativas.fotos import candidatas_principal  # noqa: E402

SAIDA = RAIZ / "curadoria/pesquisa/fotos-principais.json"


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("slugs", nargs="*", help="só estas fichas")
    args = ap.parse_args()
    feito = json.loads(SAIDA.read_text()) if SAIDA.exists() else {}
    # sem candidatas na rodada anterior: tenta de novo, agora também pelos sinônimos
    feito = {k: v for k, v in feito.items() if v["candidatas"]}
    sinonimos = load_synonyms(RAIZ / "data/raw/flora")
    for caminho in sorted((RAIZ / "curadoria/fichas").glob("*.json")):
        slug = caminho.stem
        if slug in feito or (args.slugs and slug not in args.slugs):
            continue
        ficha = json.loads(caminho.read_text())
        fotos = ficha.get("fotos") or []
        frutifera = (ficha.get("frutifera") or {}).get("valor") is True
        cands = candidatas_principal(
            ficha["nome"], sinonimos=sinonimos.get(ficha["especie_id"], []), frutifera=frutifera
        )
        feito[slug] = {
            "nome": ficha["nome"],
            "popular": ficha.get("nome_popular_principal"),
            "atual": fotos[0] if fotos else None,
            "candidatas": [c.model_dump() for c in cands],
        }
        SAIDA.write_text(json.dumps(feito, ensure_ascii=False, indent=1))
        print(slug, len(cands), flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
