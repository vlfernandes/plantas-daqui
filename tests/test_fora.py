import json
from pathlib import Path

import pytest

from nativas.flora import load_native_species
from nativas.fora import carregar_fora, tirar_de_fora
from tests.conftest import FIX

FONTE = {"titulo": "Livro", "url": "https://l.br"}


def test_o_arquivo_do_projeto_e_valido():
    fora = carregar_fora(Path(__file__).parent.parent / "curadoria" / "fora-do-catalogo.json")
    assert fora[620017]["nome"] == "Justicia brandegeeana"


@pytest.mark.parametrize("ruim", [{"motivo": "", "fonte": FONTE}, {"motivo": "x", "fonte": {"titulo": "x"}}])
def test_sem_motivo_ou_sem_fonte_e_erro(tmp_path, ruim):
    p = tmp_path / "f.json"
    p.write_text(json.dumps({"1": {"nome": "X y", **ruim}}), encoding="utf-8")
    with pytest.raises(ValueError):
        carregar_fora(p)


def test_tira_so_a_especie_e_recusa_id_trocado():
    especies = load_native_species(FIX / "flora")
    e = next(x for x in especies if x.id == 10560)
    ficam = tirar_de_fora(especies, {10560: {"nome": e.nome, "motivo": "x", "fonte": FONTE}})
    assert [x.id for x in ficam] == [x.id for x in especies if x.id != 10560]
    with pytest.raises(ValueError):
        tirar_de_fora(especies, {10560: {"nome": "Outra planta", "motivo": "x", "fonte": FONTE}})
