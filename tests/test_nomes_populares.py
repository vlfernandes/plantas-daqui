import json
from pathlib import Path

import pytest

from nativas.catalogo import carregar_nomes_populares
from nativas.flora import load_native_species
from nativas.nomes import (aplicar_coletados, carregar_coletados, fontes_da_especie, juntar, limpar_nome,
                           vocabulario_da_flora)
from tests.conftest import FIX

CURADORIA = Path(__file__).parent.parent / "curadoria"
FONTES = {"flora": {"titulo": "Flora", "url": "https://f.br"},
          "inat": {"titulo": "iNaturalist", "url": "https://i.org/taxa/{taxon}"}}


def test_os_arquivos_do_projeto_sao_validos():
    assert "grama-são-carlos" in carregar_nomes_populares(CURADORIA / "nomes-populares.json")["Axonopus compressus"]["populares"]
    assert len(carregar_coletados(CURADORIA / "nomes-coletados.json")["especies"]) > 2000


def test_nome_sem_fonte_e_erro(tmp_path):
    p = tmp_path / "n.json"
    p.write_text(json.dumps({"fontes": FONTES, "especies": {"1": {"x": "nada"}}}), encoding="utf-8")
    with pytest.raises(ValueError, match="sem fonte"):
        carregar_coletados(p)


@pytest.mark.parametrize("bruto, cientifico, esperado", [
    ("Cipó Viola ", "Xylophragma myrianthum", "cipó-viola"),
    ("IPÊ AMARELO", "Handroanthus albus", "ipê-amarelo"),
    ("Orquídea", "Cattleya labiata", None),
    ("Neomarica", "Neomarica caerulea", None),
    ("Pau-ferro-ferrea", "Libidibia ferrea", None),
    ("Guaviroba", "Campomanesia guaviroba", "guaviroba"),
    ("BRS 123", "Paspalum notatum", None),
])
def test_limpar_nome(bruto, cientifico, esperado):
    assert limpar_nome(bruto, cientifico, {"guaviroba", "ipe", "amarelo"}) == esperado


def test_juntar_so_traz_o_que_falta_e_guarda_a_primeira_fonte():
    especies = load_native_species(FIX / "flora")
    assert "pitanga" in vocabulario_da_flora(especies)
    r = juntar(especies, [("a", {10560: ["Pitanga", "Pitanga roxa"]}), ("b", {10560: ["pitanga-roxa", "Ginja"]})])
    assert r == {10560: {"pitanga-roxa": "a", "ginja": "b"}}


def test_quem_tem_ficha_so_mostra_os_nomes_da_flora():
    especies = load_native_species(FIX / "flora")
    dados = {"fontes": FONTES, "especies": {"10560": {"pitanga-roxa": "flora", "ginja": "inat:7"}}}
    com, busca = aplicar_coletados(especies, dados, curadas={10560})
    e = next(x for x in com if x.id == 10560)
    assert "pitanga-roxa" in e.nomes_populares and "ginja" not in e.nomes_populares
    assert busca == {10560: ["ginja"]}
    com, busca = aplicar_coletados(especies, dados, curadas=set())
    assert "ginja" in next(x for x in com if x.id == 10560).nomes_populares and busca == {}
    assert [f["url"] for f in fontes_da_especie(dados, 10560)] == ["https://f.br", "https://i.org/taxa/7"]
