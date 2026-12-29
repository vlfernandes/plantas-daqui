import pytest

from nativas.nomes_divididos import enderecos_retirados, montar_nome

FLORA = {"titulo": "Flora e Funga do Brasil", "url": "https://floradobrasil.jbrj.gov.br/"}
COLETADOS = {"fontes": {"flora": {"titulo": "Flora (sinônimos)", "url": "https://f.br"},
                        "inat": {"titulo": "iNaturalist", "url": "https://i.org/{taxon}"}},
             "especies": {"2": {"ingá": "inat:9", "ingá-xixica": "inat:9"}, "3": {"ingá": "flora", "ingazinho": "inat:7"}}}


def esp(i, populares, familia="Fabaceae", curada=None, foto=None, estados=("BA",), formas=("Árvore",)):
    return {"id": i, "slug": f"inga-{i}", "cientifico": f"Inga {i}", "familia": familia, "populares": list(populares),
            "biomas": [], "estados": list(estados), "endemica": False, "ameacada": None, "url_flora": "u",
            "curada": curada, "foto": foto, "formas": list(formas)}


def test_nome_que_so_existe_no_inaturalist_nao_conta():
    r = montar_nome("ingá", [esp(1, ["ingá"]), esp(2, ["ingá"]), esp(3, ["ingá", "ingazinho"]), esp(4, ["ingá-açu"])],
                    COLETADOS, {}, [], minimo=2)
    assert r["slug"] == "inga"
    assert {e["id"] for e in r["especies"]} == {1, 3}
    fontes = {e["id"]: e["fontes"] for e in r["especies"]}
    assert fontes[1] == [FLORA] and fontes[3][0]["titulo"] == "Flora (sinônimos)"


def test_titulo_da_linha_e_outro_nome_com_fonte_ou_nenhum():
    r = montar_nome("ingá", [esp(1, ["ingá", "ingá-ferro"]), esp(3, ["ingá", "ingazinho"])], COLETADOS, {}, [], minimo=2)
    assert {e["id"]: e["popular"] for e in r["especies"]} == {1: "ingá-ferro", 3: None}


def test_ficha_vale_pela_citacao_e_vem_primeiro():
    ficha = {"slug": "inga-cipo", "popular": "ingá-cipó", "nomes": ["ingá", "ingá-cipó"], "foto": {"url": "x"}, "porte_m": 9,
             "nomes_citacoes": [{"nome": "ingá", "citacoes": [{"fonte": 0, "local": "p. 299"}]}]}
    r = montar_nome("ingá", [esp(1, ["ingá"], estados="ABCDEF"), esp(5, [], curada="inga-cipo")], COLETADOS, {5: ficha},
                    [{"titulo": "Livro", "url": "https://l.br"}], minimo=2)
    primeira = r["especies"][0]
    assert (primeira["id"], primeira["popular"], primeira["porte_m"]) == (5, "ingá-cipó", 9)
    assert primeira["fontes"] == [{"titulo": "Livro", "url": "https://l.br", "local": "p. 299"}]


def test_na_ficha_o_nome_principal_vem_na_frente_e_o_cientifico_nao_vira_popular():
    f = lambda pop: {"slug": pop, "popular": pop, "nomes": ["ingá"], "foto": None, "porte_m": None}  # noqa: E731
    r = montar_nome("ingá", [esp(1, [], curada="a", estados="ABC"), esp(2, [], curada="b"), esp(3, ["ingá"])], COLETADOS,
                    {1: f("Inga 1"), 2: f("ingá")}, [], minimo=2)
    assert [(e["id"], e["popular"]) for e in r["especies"]] == [(2, "ingá"), (1, None), (3, None)]


def test_nome_de_poucas_especies_e_erro():
    with pytest.raises(ValueError):
        montar_nome("ingá", [esp(1, ["ingá"]), esp(2, ["ingá"])], COLETADOS, {}, [], minimo=2)


def test_nome_retirado_leva_a_ficha_e_nao_pode_voltar_a_lista(tmp_path):
    fichas = [{"slug": "banana-de-macaco", "popular": "guaimbê"}]
    assert enderecos_retirados({"guembé": "banana-de-macaco"}, ["ingá"], fichas) == {
        "guembe": {"slug": "banana-de-macaco", "nome": "guembé", "popular": "guaimbê"}}
    with pytest.raises(ValueError):
        enderecos_retirados({"ingá": "banana-de-macaco"}, ["ingá"], fichas)
    with pytest.raises(ValueError):
        enderecos_retirados({"guembé": "nao-existe"}, ["ingá"], fichas)
