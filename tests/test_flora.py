from tests.conftest import FIX

from nativas.flora import load_native_species


def _por_id():
    return {e.id: e for e in load_native_species(FIX / "flora")}


def test_carrega_so_nativas_aceitas_vasculares():
    assert set(_por_id()) == {10560, 901, 904}


def test_campos_da_pitangueira():
    e = _por_id()[10560]
    assert e.nome == "Eugenia uniflora"
    assert e.nome_cientifico == "Eugenia uniflora L."
    assert e.familia == "Myrtaceae"
    assert e.grupo == "Angiospermas"
    assert e.formas_vida == ("Arbusto",)
    assert set(e.estados) == {"ES", "MS"}
    assert set(e.biomas) == {"Caatinga", "Cerrado", "Mata Atlântica", "Pampa"}
    assert e.endemica is False
    assert set(e.nomes_populares) == {"pitangueira", "pitanga"}
    assert e.url_flora.endswith("FB10560")


def test_estados_so_onde_e_nativa():
    e = _por_id()[901]
    assert e.estados == ("BA",)
    assert e.biomas == ("Caatinga",)
    assert e.endemica is True
    assert e.formas_vida == ()


def test_nativa_sem_estado_nao_guarda_uf_vazia():
    e = _por_id()[904]
    assert e.estados == ()
    assert e.biomas == ("Caatinga",)
    assert e.endemica is True
