import json
from pathlib import Path

import pytest

from nativas.catalogo import carregar_nomes_populares, com_nomes_populares
from nativas.flora import load_native_species
from tests.conftest import FIX

FONTE = {"titulo": "Embrapa", "url": "https://exemplo.br"}


def test_o_arquivo_do_projeto_e_valido():
    nomes = carregar_nomes_populares(Path(__file__).parent.parent / "curadoria" / "nomes-populares.json")
    assert "grama-são-carlos" in nomes["Axonopus compressus"]["populares"]


def test_nome_sem_fonte_e_erro(tmp_path):
    p = tmp_path / "n.json"
    p.write_text(json.dumps({"Aus bus": {"populares": ["x"], "fonte": {"titulo": "", "url": ""}}}), encoding="utf-8")
    with pytest.raises(ValueError, match="sem fonte"):
        carregar_nomes_populares(p)


def test_so_completa_quem_nao_tem_nome():
    especies = load_native_species(FIX / "flora")
    sem = next(e for e in especies if not e.nomes_populares)
    novas = {e.nome: e for e in com_nomes_populares(especies, {sem.nome: {"populares": ["grama"], "fonte": FONTE}})}
    assert novas[sem.nome].nomes_populares == ("grama",)
    assert len(novas) == len(especies)
    with pytest.raises(ValueError, match="já tem"):
        com_nomes_populares(especies, {"Eugenia uniflora": {"populares": ["x"], "fonte": FONTE}})
    with pytest.raises(ValueError, match="não está"):
        com_nomes_populares(especies, {"Nada nada": {"populares": ["x"], "fonte": FONTE}})
