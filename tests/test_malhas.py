import json
import re
from pathlib import Path

import pytest

from nativas.geo import caminho_linhas, montar_malha_estados, montar_malha_uf, projetar
from nativas.ibge import UF_POR_CODIGO

RAIZ = Path(__file__).resolve().parent.parent
MALHAS = RAIZ / "site" / "dados" / "malhas"


def _quad(lon, lat):
    return {"type": "Polygon", "coordinates": [[[lon, lat], [lon + 1, lat], [lon + 1, lat - 1], [lon, lat]]]}


def test_montar_malha_uf_id_caixa_e_exclui_lagoas():
    gj = {"type": "FeatureCollection", "features": [
        {"properties": {"codarea": "4300001"}, "geometry": _quad(-52, -31)},
        {"properties": {"codarea": "4300109"}, "geometry": _quad(-53, -29)},
        {"properties": {"codarea": "4300208"}, "geometry": _quad(-51, -30)}]}
    m = montar_malha_uf("RS", gj)
    assert m["uf"] == "RS"
    assert [x["id"] for x in m["municipios"]] == [4300109, 4300208]
    x0, y0, w, h = m["caixa"]
    pts = [projetar(lon, lat) for g in (-53, -51) for lon, lat in [(g, -29), (g + 1, -29), (g + 1, -30)]]
    pts += [projetar(-51, -30), projetar(-50, -31)]
    for x, y in pts:
        assert x0 <= x <= x0 + w and y0 <= y <= y0 + h
    assert re.match(r"^M[\d.,]+", m["municipios"][0]["d"])


def test_montar_malha_estados_siglas():
    feicoes = [{"properties": {"codarea": str(c)}, "geometry": _quad(-50, -10)} for c in UF_POR_CODIGO]
    m = montar_malha_estados({"type": "FeatureCollection", "features": feicoes})
    assert sorted(m["estados"]) == sorted(UF_POR_CODIGO.values()) and len(m["estados"]) == 27
    assert m["viewBox"] == "0 0 800 800"
    with pytest.raises(ValueError):
        montar_malha_estados({"type": "FeatureCollection", "features": feicoes[:5]})


def test_caminho_linhas_line_e_multiline():
    x0, y0 = projetar(-50, -10)
    x1, y1 = projetar(-49, -10)
    linhas = {"type": "GeometryCollection", "geometries": [
        {"type": "LineString", "coordinates": [[-50, -10], [-49, -10]]},
        {"type": "MultiLineString", "coordinates": [[[-50, -10], [-49, -10]], [[-50, -10], [-49, -10]]]}]}
    d = caminho_linhas(linhas)
    seg = f"M{x0:.1f},{y0:.1f}L{x1:.1f},{y1:.1f}"
    assert d == seg * 3
    assert "Z" not in d


def test_montar_malha_estados_com_divisas():
    feicoes = [{"properties": {"codarea": str(c)}, "geometry": _quad(-50, -10)} for c in UF_POR_CODIGO]
    linhas = {"type": "GeometryCollection", "geometries": [
        {"type": "LineString", "coordinates": [[-50, -10], [-49, -10]]}]}
    m = montar_malha_estados({"type": "FeatureCollection", "features": feicoes}, linhas)
    assert m["divisas"].startswith("M") and "Z" not in m["divisas"]
    assert "divisas" not in montar_malha_estados({"type": "FeatureCollection", "features": feicoes})


@pytest.mark.skipif(not MALHAS.exists(), reason="malhas ainda não geradas")
def test_malhas_geradas_cobrem_exatamente_os_municipios_do_site():
    site = {m["g"] for m in json.loads((RAIZ / "site" / "dados" / "municipios.json").read_text(encoding="utf-8"))}
    assert len(site) == 5570
    ids = []
    for uf in UF_POR_CODIGO.values():
        m = json.loads((MALHAS / f"{uf}.json").read_text(encoding="utf-8"))
        assert m["uf"] == uf and len(m["caixa"]) == 4
        ids += [x["id"] for x in m["municipios"]]
    assert len(ids) == len(set(ids))
    assert set(ids) == site
    assert not {4300001, 4300002} & set(ids)
    estados = json.loads((MALHAS / "estados.json").read_text(encoding="utf-8"))
    assert len(estados["estados"]) == 27
    # divisas: só as linhas entre estados (o litoral vem do contorno dos biomas, em mapa.json)
    assert estados["divisas"].startswith("M") and "Z" not in estados["divisas"]
