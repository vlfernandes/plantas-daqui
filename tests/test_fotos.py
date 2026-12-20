import json

from nativas.fotos import fotos_licenciadas
from tests.conftest import FIX

INAT = FIX / "inat"


def fake_get(url: str) -> dict:
    if "/v1/observations" in url:
        return json.loads((INAT / "obs_eugenia.json").read_text())
    if "/v1/taxa/83642" in url:
        return json.loads((INAT / "taxon_eugenia.json").read_text())
    if "/v1/taxa?" in url:
        return json.loads((INAT / "busca_eugenia.json").read_text())
    raise AssertionError(url)


def test_filtra_licencas_e_completa_com_observacoes():
    fotos = fotos_licenciadas("Eugenia uniflora", fake_get, maximo=5)
    assert len(fotos) == 5
    assert all(f.licenca in {"cc0", "cc-by", "cc-by-sa"} for f in fotos)
    assert all(f.origem.startswith("https://www.inaturalist.org/photos/") for f in fotos)
    assert "999" not in " ".join(f.origem for f in fotos)


def test_foto_do_taxon_vem_primeiro_e_sem_repetir():
    fotos = fotos_licenciadas("Eugenia uniflora", fake_get, maximo=5)
    assert fotos[0].origem == "https://www.inaturalist.org/photos/178119392"
    assert len({f.origem for f in fotos}) == len(fotos)


def test_url_em_tamanho_medio():
    fotos = fotos_licenciadas("Eugenia uniflora", fake_get, maximo=5)
    assert all("/square" not in f.url for f in fotos)


def test_nome_inexistente():
    assert fotos_licenciadas("Nada inexistente", lambda url: {"results": []}) == []
