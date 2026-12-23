import json

import pytest

from nativas.fotos import candidatas_galeria
from scripts.aplicar_galeria import aplicar, numeradas
from tests.conftest import FIX


def _foto(pid, lic="cc-by", lado=2000):
    return {"id": pid, "license_code": lic, "url": f"https://x/photos/{pid}/square.jpg", "attribution": f"(c) {pid}",
            "original_dimensions": {"width": lado, "height": lado}}


def _obs(oid, user, *fotos):
    return {"id": oid, "user": {"id": user}, "photos": list(fotos)}


def _get(respostas):
    pedidos = []

    def get(url):
        pedidos.append(url)
        if "/taxa?" in url:
            return {"results": [{"id": 7, "name": "Eugenia uniflora"}] if "uniflora" in url else []}
        lugar = "br" if "place_id=6878" in url else "mundo"
        fase = "flor" if "term_value_id=13" in url else "fruto" if "term_value_id=14" in url else ""
        return {"results": respostas.get((lugar, fase), [])}

    get.pedidos = pedidos
    return get


def _ids(cands):
    return [int(c["foto"].origem.rsplit("/", 1)[1]) for c in cands]


def test_intercala_flor_fruto_e_gerais_e_brasil_antes_do_mundo():
    get = _get({("br", "flor"): [_obs(1, 1, _foto(10)), _obs(2, 2, _foto(20))],
                ("br", "fruto"): [_obs(3, 3, _foto(30))],
                ("br", ""): [_obs(1, 1, _foto(10)), _obs(4, 4, _foto(40))],
                ("mundo", ""): [_obs(5, 5, _foto(50))]})
    c = candidatas_galeria("Eugenia uniflora", get)
    assert _ids(c) == [10, 30, 20, 40, 50]
    assert [x["fase"] for x in c] == ["flor", "fruto", "flor", "", ""]
    assert [x["brasil"] for x in c] == [True] * 4 + [False]
    assert all("quality_grade=research" in u for u in get.pedidos if "/observations" in u)


def test_so_licenca_livre_tamanho_minimo_e_limite_por_observacao():
    get = _get({("br", ""): [_obs(1, 1, _foto(1, "cc-by-nc"), _foto(2, None), _foto(3, lado=300),
                                  _foto(4), _foto(5), _foto(6))]})
    assert _ids(candidatas_galeria("Eugenia uniflora", get)) == [4, 5]


def test_limite_por_autor_maximo_e_sinonimo():
    get = _get({("br", ""): [_obs(i, 1, _foto(i)) for i in range(1, 9)] + [_obs(9, 2, _foto(9))]})
    assert _ids(candidatas_galeria("Outro nome", get, sinonimos=["Eugenia uniflora"], por_autor=3)) == [1, 2, 3, 9]
    assert len(candidatas_galeria("Eugenia uniflora", get, maximo=2)) == 2


def test_aplicar_muda_so_as_fotos_e_mantem_a_formatacao(tmp_path):
    ficha = json.loads((FIX / "fichas" / "boa.json").read_text(encoding="utf-8"))
    arq = tmp_path / "pitanga.json"
    arq.write_text(json.dumps(ficha, ensure_ascii=False, indent=2), encoding="utf-8")
    nova = {"url": "u", "autor": "(c) Ana", "licenca": "cc0", "origem": "o"}
    item = {"atuais": ficha["fotos"], "candidatas": [{"foto": nova, "fase": "flor", "brasil": True}]}
    assert len(numeradas(item)) == 2
    assert aplicar(arq, item, [2, 1]) is True
    texto = arq.read_text(encoding="utf-8")
    assert not texto.endswith("\n")
    assert json.loads(texto) == {**ficha, "fotos": [nova, ficha["fotos"][0]]}
    assert aplicar(arq, item, [2]) is False
    for ruim in ([], [1, 1], [3], [0]):
        with pytest.raises(ValueError):
            aplicar(arq, item, ruim)
