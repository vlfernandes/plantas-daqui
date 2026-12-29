import json
from pathlib import Path

import pytest

from nativas.catalogo import carregar_nomes_populares
from nativas.flora import load_native_species
from nativas.nomes import (aplicar_coletados, arrumar_nomes, carregar_coletados, carregar_errados, carregar_ofensivos,
                           e_ofensivo, fontes_da_especie, juntar, limpar_nome, vocabulario_da_flora)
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


@pytest.mark.parametrize("nome, sai", [
    ("chá-de-bugre", True), ("Coração–de-negro", True), ("perta-cu", True), ("erva-de-bugre", True),
    ("salsa-do-rio-negro", False), ("pau-mulato", False), ("jurema-preta", False), ("cupuaçu", False),
    ("jabuticaba-floribunda", False), ("urucu", False)])
def test_nomes_ofensivos(nome, sai):
    padrao, das_fichas = carregar_ofensivos(CURADORIA / "nomes-ofensivos.json")
    assert e_ofensivo(nome, padrao) is sai
    assert all(e_ofensivo(n, padrao) for ns in das_fichas.values() for n in ns)


def test_arrumar_nomes_tira_da_lista_mas_guarda_para_a_busca():
    from dataclasses import replace
    padrao, _ = carregar_ofensivos(CURADORIA / "nomes-ofensivos.json")
    e = replace(next(x for x in load_native_species(FIX / "flora") if x.id == 10560),
                nomes_populares=("pitanga", "pau-de-bugre", "olhio-de-boi"))
    [f], busca = arrumar_nomes([e], padrao)
    assert f.nomes_populares == ("pitanga", "olho-de-boi") and busca == {10560: ["pau-de-bugre"]}


def test_arrumar_nomes_tira_o_nome_errado_so_da_especie_dele():
    from dataclasses import replace
    padrao, _ = carregar_ofensivos(CURADORIA / "nomes-ofensivos.json")
    e = replace(next(x for x in load_native_species(FIX / "flora") if x.id == 10560),
                nomes_populares=("pitanga", "chuchu", "Cereja-do-mato"))
    outra = replace(e, id=1)
    [f, g], busca = arrumar_nomes([e, outra], padrao, {10560: ["chuchu"]})
    assert f.nomes_populares == ("pitanga", "cereja-do-mato") and g.nomes_populares == ("pitanga", "chuchu", "cereja-do-mato")
    assert busca == {10560: ["chuchu"]}


def test_nomes_errados_sao_da_flora():
    """Nome que já saiu da Flora ou das fontes não precisa mais estar na lista."""
    errados = carregar_errados(CURADORIA / "nomes-errados.json")
    assert errados and all(nomes for nomes in errados.values())


def test_arrumar_nomes_junta_os_hifens_repetidos_da_flora():
    from dataclasses import replace
    padrao, _ = carregar_ofensivos(CURADORIA / "nomes-ofensivos.json")
    e = replace(next(x for x in load_native_species(FIX / "flora") if x.id == 10560),
                nomes_populares=("sangue---de---boi", "jurubeba---de-–-cupim", "maracujá- de-morcego", "pau-rosa", "pau---rosa"))
    [f], _ = arrumar_nomes([e], padrao)
    assert f.nomes_populares == ("sangue-de-boi", "jurubeba-de-cupim", "maracujá-de-morcego", "pau-rosa")


def test_importar_nomes_aplica_a_revisao_e_nao_duplica():
    from scripts.importar_nomes import acrescentar, aplicar_revisao
    itens = [{"nome": "a-b", "obs": "x", "citacoes": [1]}, {"nome": "ruim", "citacoes": [1]}, {"nome": "erado", "citacoes": [1]}]
    r = aplicar_revisao(itens, {"ruim": "motivo"}, {"erado": {"nome": "errado"}})
    assert r == [{"nome": "a-b", "citacoes": [1]}, {"nome": "errado", "citacoes": [1]}]
    assert acrescentar(r, r, set()) == r and acrescentar([], r, {"a b"}) == r[1:]
