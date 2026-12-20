import pytest

from nativas.catalogo import buscar_por_nome, construir_catalogo, especies_para_municipio, get_especie
from nativas.flora import load_native_species
from nativas.ibge import Municipio
from tests.conftest import FIX


def _db(tmp_path, municipios):
    db = tmp_path / "c.sqlite"
    construir_catalogo(load_native_species(FIX / "flora"), municipios, db)
    return db


def test_especies_por_municipio_multibioma(tmp_path):
    db = _db(tmp_path, [
        Municipio(3205309, "Vitória", "ES", ("Mata Atlântica",)),
        Municipio(2927408, "Salvador", "BA", ("Mata Atlântica", "Caatinga")),
    ])
    assert [e.id for e in especies_para_municipio(db, 3205309)] == [10560]
    assert [e.id for e in especies_para_municipio(db, 2927408)] == [901, 904]


def test_bioma_extra(tmp_path):
    db = _db(tmp_path, [Municipio(5003207, "Corumbá", "MS", ("Pantanal",))])
    assert especies_para_municipio(db, 5003207) == []
    assert [e.id for e in especies_para_municipio(db, 5003207, ["Cerrado"])] == [10560]


def test_municipio_desconhecido(tmp_path):
    db = _db(tmp_path, [])
    assert especies_para_municipio(db, 123) == []


@pytest.mark.parametrize("termo", ["pitanga", "PITANGA", "Pitánga", "eugenia", "uniflora"])
def test_busca_sem_acento_e_caixa(tmp_path, termo):
    db = _db(tmp_path, [])
    assert buscar_por_nome(db, termo)[0].id == 10560


def test_get_especie_ida_e_volta(tmp_path):
    db = _db(tmp_path, [])
    original = {e.id: e for e in load_native_species(FIX / "flora")}[10560]
    assert get_especie(db, 10560) == original
    assert get_especie(db, 999999) is None


def test_reconstruir_apaga_o_anterior(tmp_path):
    db = _db(tmp_path, [])
    construir_catalogo([], [], db)
    assert get_especie(db, 10560) is None


def _esp(i, nome, populares):
    from nativas.flora import Especie

    return Especie(i, nome, nome, "F", "Angiospermas", (), ("SP",), ("Mata Atlântica",), False, populares, "u")


def test_palavra_inteira_antes_de_prefixo(tmp_path):
    db = tmp_path / "c.sqlite"
    construir_catalogo([
        _esp(1, "Aristolochia gibertii", ("ipemi",)),
        _esp(2, "Handroanthus albus", ("ipê-amarelo",)),
        _esp(3, "Carapichea ipecacuanha", ()),
    ], [], db)
    assert [e.id for e in buscar_por_nome(db, "ipe")] == [2, 1, 3]


def test_especie_sem_estado_casa_so_pelo_bioma(tmp_path):
    db = _db(tmp_path, [
        Municipio(2611101, "Petrolina", "PE", ("Caatinga",)),
        Municipio(3205309, "Vitória", "ES", ("Mata Atlântica",)),
    ])
    assert 904 in [e.id for e in especies_para_municipio(db, 2611101)]
    assert 904 not in [e.id for e in especies_para_municipio(db, 3205309)]
