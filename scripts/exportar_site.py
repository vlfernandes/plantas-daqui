"""Exporta para o site: curadas.json, plantas/, fontes.json, catalogo/, municipios.json, busca/.

Uso: python scripts/exportar_site.py [--saida site/dados]
"""
from __future__ import annotations

import argparse
import json
import sys
from functools import partial
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from nativas.catalogo import get_especie  # noqa: E402
from nativas.exportar import carregar_ameacadas, exportar, exportar_catalogo  # noqa: E402
from nativas.geo import carregar_centroides  # noqa: E402


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--saida", type=Path, default=RAIZ / "site" / "dados")
    ap.add_argument("--curadoria", type=Path, default=RAIZ / "curadoria")
    ap.add_argument("--catalogo", type=Path, default=RAIZ / "data" / "catalogo.sqlite")
    ap.add_argument("--raw", type=Path, default=RAIZ / "data" / "raw")
    args = ap.parse_args()
    n = exportar(args.curadoria / "fichas", args.curadoria / "fontes.yaml", args.saida,
                 partial(get_especie, args.catalogo))
    print(f"{n} fichas curadas exportadas para {args.saida}")
    curadas = json.loads((args.saida / "curadas.json").read_text(encoding="utf-8"))
    fotos_path = args.raw / "fotos_catalogo.json"
    fotos = ({k: v for k, v in json.loads(fotos_path.read_text(encoding="utf-8")).items() if not k.startswith("_")}
             if fotos_path.exists() else None)
    centroides = carregar_centroides(args.raw / "centroides.json")
    ne, nm = exportar_catalogo(args.catalogo, {c["id"]: c["slug"] for c in curadas},
                               carregar_ameacadas(args.curadoria / "pesquisa" / "ameacadas.csv"),
                               centroides, args.saida, fotos)
    print(f"{ne} espécies e {nm} municípios exportados")
    return 0


if __name__ == "__main__":
    sys.exit(main())
