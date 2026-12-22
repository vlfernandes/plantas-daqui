"""Exporta as fichas curadas e as fontes para o site: curadas.json, plantas/<slug>.json, fontes.json.

Uso: python scripts/exportar_site.py [--saida site/dados]
"""
from __future__ import annotations

import argparse
import sys
from functools import partial
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from nativas.catalogo import get_especie  # noqa: E402
from nativas.exportar import exportar  # noqa: E402


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--saida", type=Path, default=RAIZ / "site" / "dados")
    ap.add_argument("--curadoria", type=Path, default=RAIZ / "curadoria")
    ap.add_argument("--catalogo", type=Path, default=RAIZ / "data" / "catalogo.sqlite")
    args = ap.parse_args()
    n = exportar(args.curadoria / "fichas", args.curadoria / "fontes.yaml", args.saida,
                 partial(get_especie, args.catalogo))
    print(f"{n} fichas curadas exportadas para {args.saida}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
