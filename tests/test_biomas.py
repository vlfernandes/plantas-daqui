import json
from pathlib import Path

import pytest

from nativas.biomas import aplicar_biomas_extra, carregar_biomas_extra, fontes_de_bioma
from nativas.flora import load_native_species
from tests.conftest import FIX

FONTE = {"titulo": "Livro", "url": "https://l.br"}


def test_o_arquivo_do_projeto_e_valido():
    extra = carregar_biomas_extra(Path(__file__).parent.parent / "curadoria" / "biomas-extra.json")
    assert extra[622196]["biomas"] == ["Caatinga", "Mata Atlântica"]  # juazeiro


@pytest.mark.parametrize("ruim", [{"biomas": ["Mata"], "fonte": FONTE}, {"biomas": [], "fonte": FONTE},
                                  {"biomas": ["Pampa"], "fonte": {"titulo": "x"}}])
def test_bioma_desconhecido_ou_sem_fonte_e_erro(tmp_path, ruim):
    p = tmp_path / "b.json"
    p.write_text(json.dumps({"1": {"nome": "X y", **ruim}}), encoding="utf-8")
    with pytest.raises(ValueError):
        carregar_biomas_extra(p)


def test_soma_aos_da_flora_e_recusa_id_trocado():
    especies = load_native_species(FIX / "flora")
    e = next(x for x in especies if x.id == 10560)
    novas = aplicar_biomas_extra(especies, {10560: {"nome": e.nome, "biomas": ["Pantanal"], "fonte": FONTE}})
    assert set(next(x for x in novas if x.id == 10560).biomas) == {*e.biomas, "Pantanal"}
    with pytest.raises(ValueError, match="não é"):
        aplicar_biomas_extra(especies, {10560: {"nome": "Outra planta", "biomas": ["Pampa"], "fonte": FONTE}})
    assert fontes_de_bioma({1: {"biomas": ["Pampa"], "fonte": FONTE}})["1"]["calculado"] is False
