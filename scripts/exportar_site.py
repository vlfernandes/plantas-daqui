"""Exporta para o site: curadas.json, plantas/, fontes.json, fontes-regras.json, catalogo/, municipios.json, busca/.

Uso: python scripts/exportar_site.py [--saida site/dados]
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from functools import partial
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from nativas.catalogo import get_especie  # noqa: E402
from nativas.exportar import (carregar_ameacadas, exportar, exportar_catalogo,  # noqa: E402
                              exportar_fontes_regras)
from nativas.geo import PROJECAO, carregar_centroides, montar_mapa  # noqa: E402


URL_BIOMAS = "https://geoftp.ibge.gov.br/informacoes_ambientais/estudos_ambientais/biomas/vetores/Biomas_250mil.zip"
NODE_BIN = "/opt/homebrew/opt/node@24/bin"


def gerar_mapa(raw: Path, saida: Path) -> int:
    """Malha de biomas do IBGE -> mapshaper (simplifica mantendo topologia, dissolve o contorno) -> mapa.json."""
    import urllib.request
    import zipfile

    pasta = raw / "biomas_250mil"
    shp = pasta / "lm_bioma_250.shp"
    if not shp.exists():
        pasta.mkdir(parents=True, exist_ok=True)
        zip_path = raw / "Biomas_250mil.zip"
        if not zip_path.exists():
            urllib.request.urlretrieve(URL_BIOMAS, zip_path)
        zipfile.ZipFile(zip_path).extractall(pasta)
    simp = raw / "biomas_simplificado"
    simp.mkdir(exist_ok=True)
    mapshaper = RAIZ / "site" / "node_modules" / ".bin" / "mapshaper"
    env = {**os.environ, "PATH": f"{NODE_BIN}:{os.environ['PATH']}"}
    # Comando registrado: simplifica a 0,2% dos vértices (Visvalingam, keep-shapes, topologia compartilhada),
    # grava os biomas, dissolve tudo no contorno do Brasil e grava. Coordenadas com 4 casas (~11 m).
    cmd = [str(mapshaper), str(shp), "encoding=utf8",
           "-simplify", "0.2%", "keep-shapes",
           "-o", str(simp / "biomas.geojson"), "format=geojson", "precision=0.0001", "force",
           "-dissolve",
           "-o", str(simp / "contorno.geojson"), "format=geojson", "precision=0.0001", "force"]
    subprocess.run(cmd, check=True, env=env)
    mapa = montar_mapa(json.loads((simp / "biomas.geojson").read_text(encoding="utf-8")),
                       json.loads((simp / "contorno.geojson").read_text(encoding="utf-8")))
    (saida / "mapa.json").write_text(json.dumps(mapa, ensure_ascii=False, separators=(",", ":")) + "\n",
                                     encoding="utf-8")
    (saida / "projecao.json").write_text(json.dumps(PROJECAO, indent=1) + "\n", encoding="utf-8")
    return len((saida / "mapa.json").read_bytes())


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
    print(f"{exportar_fontes_regras(args.curadoria / 'fontes.yaml', args.saida)} fontes das regras (Sobre)")
    curadas = json.loads((args.saida / "curadas.json").read_text(encoding="utf-8"))
    fotos_path = args.raw / "fotos_catalogo.json"
    fotos = ({k: v for k, v in json.loads(fotos_path.read_text(encoding="utf-8")).items() if not k.startswith("_")}
             if fotos_path.exists() else None)
    centroides = carregar_centroides(args.raw / "centroides.json")
    ne, nm = exportar_catalogo(args.catalogo, {c["id"]: c["slug"] for c in curadas},
                               carregar_ameacadas(args.curadoria / "pesquisa" / "ameacadas.csv"),
                               centroides, args.saida, fotos)
    print(f"{ne} espécies e {nm} municípios exportados")
    print(f"mapa.json: {gerar_mapa(args.raw, args.saida)} bytes")
    return 0


if __name__ == "__main__":
    sys.exit(main())
