"""Geografia do site: centroides dos municípios (IBGE, API de malhas)."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Callable

URL_CENTROIDES = "https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR/metadados?intrarregiao=municipio"

def _ibge_get_json(url: str):
    import httpx

    r = httpx.get(url, timeout=120, follow_redirects=True)
    r.raise_for_status()
    return r.json()


def carregar_centroides(cache: Path, get_json: Callable[[str], list] = _ibge_get_json) -> dict[int, tuple[float, float]]:
    """{geocódigo: (lat, lon)} com 4 casas. Usa o cache se existir; senão faz uma chamada e grava o cache."""
    cache = Path(cache)
    if cache.exists():
        bruto = json.loads(cache.read_text(encoding="utf-8"))
        return {int(g): (lat, lon) for g, (lat, lon) in bruto.items()}
    resultado = {int(m["id"]): (round(m["centroide"]["latitude"], 4), round(m["centroide"]["longitude"], 4))
                 for m in get_json(URL_CENTROIDES) if m.get("centroide")}
    cache.parent.mkdir(parents=True, exist_ok=True)
    cache.write_text(json.dumps({str(g): list(v) for g, v in sorted(resultado.items())}) + "\n", encoding="utf-8")
    return resultado


# ---- mapa dos biomas -------------------------------------------------------
import math  # noqa: E402

# Projeção equiretangular compartilhada com o site (site/dados/projecao.json).
# x = (lon - lon0) * cos(lat_ref) * k ; y = (lat0 - lat) * k   (y cresce para o sul, como no SVG)
PROJECAO = {"lon0": -74.5, "lat0": 5.5, "k": 20.0, "lat_ref": -15.0, "viewBox": "0 0 800 800"}


def projetar(lon: float, lat: float) -> tuple[float, float]:
    p = PROJECAO
    return ((lon - p["lon0"]) * math.cos(math.radians(p["lat_ref"])) * p["k"], (p["lat0"] - lat) * p["k"])


def caminho_svg(geometria: dict) -> str:
    """Polygon/MultiPolygon GeoJSON (lon, lat) -> string `d` de SVG; anéis fechados com Z, 1 casa decimal."""
    if geometria["type"] == "Polygon":
        poligonos = [geometria["coordinates"]]
    elif geometria["type"] == "MultiPolygon":
        poligonos = geometria["coordinates"]
    else:
        raise ValueError(f"geometria não suportada: {geometria['type']}")
    partes = []
    for poligono in poligonos:
        for anel in poligono:
            pts = [projetar(lon, lat) for lon, lat in anel]
            if len(pts) > 1 and pts[0] == pts[-1]:
                pts = pts[:-1]
            partes.append("M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in pts) + "Z")
    return "".join(partes)


# Atributo `Bioma` do shapefile do IBGE (Biomas_250mil, UTF-8) -> nome usado no site.
BIOMAS = ("Amazônia", "Caatinga", "Cerrado", "Mata Atlântica", "Pampa", "Pantanal")


def montar_mapa(biomas_geojson: dict, contorno_geojson: dict) -> dict:
    """{viewBox, biomas: {Bioma: d}, contorno: d}. Ignora feições que não sejam um dos seis biomas."""
    biomas = {}
    for f in biomas_geojson["features"]:
        nome = (f["properties"].get("Bioma") or "").strip()
        if nome in BIOMAS:
            biomas[nome] = caminho_svg(f["geometry"])
    faltam = set(BIOMAS) - set(biomas)
    if faltam:
        raise ValueError(f"biomas ausentes na malha: {sorted(faltam)}")
    if contorno_geojson["type"] == "GeometryCollection":  # saída do mapshaper para uma única feição
        geometrias = contorno_geojson["geometries"]
    else:
        geometrias = [f["geometry"] for f in contorno_geojson["features"]]
    contorno = "".join(caminho_svg(g) for g in geometrias)
    return {"viewBox": PROJECAO["viewBox"], "biomas": {b: biomas[b] for b in BIOMAS}, "contorno": contorno}
