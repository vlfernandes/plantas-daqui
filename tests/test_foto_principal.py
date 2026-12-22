from nativas.fotos import candidatas_principal


def _obs(oid, user, pid, lic="cc-by"):
    return {
        "id": oid,
        "user": {"id": user},
        "photos": [
            {"id": pid, "license_code": lic, "url": f"https://x/photos/{pid}/square.jpg", "attribution": f"(c) u{user}"},
            {"id": pid + 1, "license_code": "cc-by", "url": f"https://x/photos/{pid + 1}/square.jpg", "attribution": "x"},
        ],
    }


def _get(respostas):
    pedidos = []

    def get(url):
        pedidos.append(url)
        if "/taxa?" in url:
            return {"results": [{"id": 7, "name": "Handroanthus heptaphyllus"}]}
        for chave, resp in respostas.items():
            if chave in url:
                return resp
        return {"results": []}

    get.pedidos = pedidos
    return get


def test_prefere_floridas_no_brasil_mais_votadas_primeira_foto_de_cada_observacao():
    get = _get({"term_value_id=13": {"results": [_obs(1, 10, 100), _obs(2, 11, 200)]}})
    fotos = candidatas_principal("Handroanthus heptaphyllus", get)
    assert [f.origem for f in fotos] == [
        "https://www.inaturalist.org/photos/100",
        "https://www.inaturalist.org/photos/200",
    ]
    url = next(u for u in get.pedidos if "term_value_id=13" in u)
    assert "place_id=6878" in url and "order_by=votes" in url and "quality_grade=research" in url
    assert "/medium." in fotos[0].url


def test_frutifera_tenta_frutos_antes_das_flores():
    get = _get({"term_value_id=14": {"results": [_obs(3, 12, 300)]}, "term_value_id=13": {"results": [_obs(1, 10, 100)]}})
    fotos = candidatas_principal("Handroanthus heptaphyllus", get, frutifera=True)
    assert fotos[0].origem.endswith("/300")
    assert fotos[1].origem.endswith("/100")


def test_uma_por_autor_e_licenca_livre_na_primeira_foto():
    get = _get({"term_value_id=13": {"results": [_obs(1, 10, 100), _obs(2, 10, 200), _obs(4, 13, 400, lic="cc-by-nc")]}})
    fotos = candidatas_principal("Handroanthus heptaphyllus", get)
    assert [f.origem for f in fotos] == ["https://www.inaturalist.org/photos/100"]


def test_sem_anotacao_cai_nas_mais_votadas_do_brasil():
    get = _get({"place_id=6878&quality_grade": {"results": [_obs(5, 14, 500)]}})
    fotos = candidatas_principal("Handroanthus heptaphyllus", get)
    assert fotos[0].origem.endswith("/500")


def test_nome_desconhecido_sem_candidatas():
    assert candidatas_principal("Nada", lambda url: {"results": []}) == []
