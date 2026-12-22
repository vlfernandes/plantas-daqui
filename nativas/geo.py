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


def caminho_svg(geometria: dict, casas: int = 1) -> str:
    """Polygon/MultiPolygon GeoJSON (lon, lat) -> string `d` de SVG; anéis fechados com Z, `casas` casas decimais."""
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
            partes.append("M" + "L".join(f"{x:.{casas}f},{y:.{casas}f}" for x, y in pts) + "Z")
    return "".join(partes)


def caminho_linhas(colecao: dict, casas: int = 1) -> str:
    """GeometryCollection de LineString/MultiLineString (saída do `-innerlines` do mapshaper) -> `d` aberto."""
    linhas = []
    for g in colecao["geometries"]:
        if g["type"] == "LineString":
            linhas.append(g["coordinates"])
        elif g["type"] == "MultiLineString":
            linhas.extend(g["coordinates"])
        else:
            raise ValueError(f"geometria não suportada: {g['type']}")
    return "".join("M" + "L".join(f"{x:.{casas}f},{y:.{casas}f}" for x, y in (projetar(lon, lat) for lon, lat in linha))
                   for linha in linhas)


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


# ---- malhas de estados e municípios ----------------------------------------
def _pontos(geometria: dict):
    poligonos = [geometria["coordinates"]] if geometria["type"] == "Polygon" else geometria["coordinates"]
    for poligono in poligonos:
        for anel in poligono:
            for lon, lat in anel:
                yield projetar(lon, lat)


def montar_malha_estados(geojson: dict, divisas: dict | None = None) -> dict:
    """{viewBox, estados: {UF: d}[, divisas: d]} a partir da malha de estados do IBGE (`codarea` = código da UF).

    `divisas`: só as linhas entre dois estados (`-innerlines` sobre a mesma malha simplificada), para o mapa
    desenhar as divisas sem repetir o litoral, que já vem mais fino no contorno dos biomas."""
    from nativas.ibge import UF_POR_CODIGO

    estados = {}
    for f in geojson["features"]:
        estados[UF_POR_CODIGO[int(f["properties"]["codarea"])]] = caminho_svg(f["geometry"])
    faltam = set(UF_POR_CODIGO.values()) - set(estados)
    if faltam:
        raise ValueError(f"estados ausentes na malha: {sorted(faltam)}")
    malha = {"viewBox": PROJECAO["viewBox"], "estados": {u: estados[u] for u in sorted(estados)}}
    if divisas is not None:
        malha["divisas"] = caminho_linhas(divisas)
    return malha


def montar_malha_uf(uf: str, geojson: dict) -> dict:
    """{uf, caixa: [x, y, w, h], municipios: [{id, d}]}; municípios com 2 casas; lagoas ficam de fora."""
    from nativas.exportar import AREAS_NAO_MUNICIPAIS

    municipios, xs, ys = [], [], []
    for f in geojson["features"]:
        g = int(f["properties"]["codarea"])
        if g in AREAS_NAO_MUNICIPAIS:
            continue
        municipios.append({"id": g, "d": caminho_svg(f["geometry"], 2)})
        for x, y in _pontos(f["geometry"]):
            xs.append(x)
            ys.append(y)
    x0, y0 = math.floor(min(xs) * 10) / 10, math.floor(min(ys) * 10) / 10
    x1, y1 = math.ceil(max(xs) * 10) / 10, math.ceil(max(ys) * 10) / 10
    municipios.sort(key=lambda m: m["id"])
    return {"uf": uf, "caixa": [round(x0, 1), round(y0, 1), round(x1 - x0, 1), round(y1 - y0, 1)],
            "municipios": municipios}
