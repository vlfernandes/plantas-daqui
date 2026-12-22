import json

from nativas.geo import URL_CENTROIDES, carregar_centroides

API = [{"id": "4106902", "centroide": {"longitude": -49.288249, "latitude": -25.477851}},
       {"id": "3205309", "centroide": {"longitude": -40.3, "latitude": -20.3}}]


def test_centroides_baixa_e_grava_cache(tmp_path):
    chamadas = []
    cache = tmp_path / "raw" / "centroides.json"

    def get_json(url):
        chamadas.append(url)
        return API

    c = carregar_centroides(cache, get_json)
    assert chamadas == [URL_CENTROIDES]
    assert c[4106902] == (-25.4779, -49.2882)
    assert cache.exists()


def test_centroides_cache(tmp_path):
    cache = tmp_path / "centroides.json"
    cache.write_text(json.dumps({"4106902": [-25.4779, -49.2882]}), encoding="utf-8")

    def get_json(url):
        raise AssertionError("não deveria chamar a rede")

    assert carregar_centroides(cache, get_json)[4106902] == (-25.4779, -49.2882)



# ---- mapa dos biomas -------------------------------------------------------
from pathlib import Path  # noqa: E402

from nativas.geo import PROJECAO, caminho_svg, projetar  # noqa: E402

RAIZ = Path(__file__).resolve().parent.parent
CIDADES = [("Curitiba", "PR"), ("Manaus", "AM"), ("Petrolina", "PE"), ("Corumbá", "MS"),
           ("Sant'Ana do Livramento", "RS")]


def test_projetar_origem_e_sentido():
    x0, y0 = projetar(PROJECAO["lon0"], PROJECAO["lat0"])
    assert (x0, y0) == (0.0, 0.0)
    x, y = projetar(PROJECAO["lon0"] + 1, PROJECAO["lat0"] - 1)
    assert x > 0 and y > 0  # y cresce para o sul (SVG)


def test_projecao_fixtures():
    municipios = json.loads((RAIZ / "site" / "dados" / "municipios.json").read_text(encoding="utf-8"))
    pontos = []
    for nome, uf in CIDADES:
        m = next(m for m in municipios if m["n"] == nome and m["uf"] == uf)
        x, y = projetar(m["lon"], m["lat"])
        pontos.append({"nome": nome, "uf": uf, "lat": m["lat"], "lon": m["lon"], "x": x, "y": y})
    destino = RAIZ / "site" / "tests" / "fixtures" / "projecao.json"
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(json.dumps({"projecao": PROJECAO, "pontos": pontos}, ensure_ascii=False, indent=1) + "\n",
                       encoding="utf-8")
    assert len(pontos) == 5


def test_caminho_svg_fecha_aneis():
    poligono = {"type": "Polygon", "coordinates": [
        [[-50, -10], [-49, -10], [-49, -11], [-50, -10]],
        [[-49.8, -10.2], [-49.5, -10.2], [-49.5, -10.5], [-49.8, -10.2]]]}
    multi = {"type": "MultiPolygon", "coordinates": [poligono["coordinates"], poligono["coordinates"][:1]]}
    for g, aneis in ((poligono, 2), (multi, 3)):
        d = caminho_svg(g)
        assert d.count("M") == aneis and d.count("Z") == aneis
        assert d.endswith("Z")
    # 1 casa decimal
    x, y = projetar(-50, -10)
    assert caminho_svg(poligono).startswith(f"M{x:.1f},{y:.1f}")


def test_montar_mapa_ignora_nao_bioma_e_aceita_colecao():
    from nativas.geo import BIOMAS, montar_mapa

    quad = {"type": "Polygon", "coordinates": [[[-50, -10], [-49, -10], [-49, -11], [-50, -10]]]}
    feicoes = [{"properties": {"Bioma": b}, "geometry": quad} for b in BIOMAS]
    feicoes.append({"properties": {"Bioma": "Sistema Costeiro"}, "geometry": quad})
    mapa = montar_mapa({"type": "FeatureCollection", "features": feicoes},
                       {"type": "GeometryCollection", "geometries": [quad]})
    assert list(mapa["biomas"]) == list(BIOMAS)
    assert mapa["contorno"].startswith("M") and mapa["contorno"].endswith("Z")


def test_caminho_svg_casas():
    x, y = projetar(-50.123456, -10.654321)
    tri = {"type": "Polygon", "coordinates": [[[-50.123456, -10.654321], [-49, -10], [-49, -11], [-50.123456, -10.654321]]]}
    assert caminho_svg(tri, casas=2).startswith(f"M{x:.2f},{y:.2f}")
    assert caminho_svg(tri).startswith(f"M{x:.1f},{y:.1f}")
