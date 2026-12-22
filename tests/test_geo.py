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


def test_lagoas_do_rs_tem_centroide(tmp_path):
    c = carregar_centroides(tmp_path / "c.json", lambda url: API)
    assert 4300001 in c and 4300002 in c
