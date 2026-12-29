from scripts.conferir_nomes import nomes_do_texto, suspeitas

CIENTIFICOS = {"monstera adansonii": "Monstera adansonii", "monstera deliciosa": "Monstera deliciosa",
               "monstera pertusa": "Monstera adansonii"}
NOMES = {"costela de adao", "banana de macaco", "imbe"}


def test_liga_o_nome_a_especie_mais_perto():
    t = "Banana-de-macaco (Monstera adansonii), trepadeira. Costela-de-adão, Monstera deliciosa, vem do México."
    assert nomes_do_texto(t, CIENTIFICOS, NOMES) == {
        ("banana de macaco", "Monstera adansonii"), ("costela de adao", "Monstera deliciosa")}


def test_sinonimo_conta_para_o_nome_aceito_e_hifen_de_fim_de_linha_nao_atrapalha():
    assert nomes_do_texto("Monstera pertusa: costela-de-\nadão", CIENTIFICOS, NOMES) == {
        ("costela de adao", "Monstera adansonii")}


def test_nome_longe_de_qualquer_especie_nao_conta():
    assert nomes_do_texto("Monstera deliciosa. " + "palavra " * 40 + "imbé", CIENTIFICOS, NOMES) == set()


def _ficha(principal, *outros):
    return {"principal": principal, "nomes": [principal, *outros]}


def test_suspeita_de_nome_que_e_de_outra_planta():
    usos = {"costela de adao": {"Monstera deliciosa": 4, "Monstera adansonii": 1}}
    s = suspeitas({"Monstera adansonii": _ficha("costela-de-adão")}, usos)
    assert s["Monstera adansonii"]["de_outra"] == ["Monstera deliciosa", 4]


def test_suspeita_de_nome_pouco_usado_quando_ha_outro_bem_mais_comum():
    usos = {"taperebazeiro": {"Spondias mombin": 2}, "cajazeira": {"Spondias mombin": 16}}
    s = suspeitas({"Spondias mombin": _ficha("taperebazeiro", "cajazeira")}, usos)
    assert s["Spondias mombin"]["mais_usado"] == ["cajazeira", 16]


def test_epiteto_do_nome_cientifico_nao_conta_como_nome_popular():
    usos = {"abieiro": {"Pouteria caimito": 7}, "caimito": {"Pouteria caimito": 29}}
    assert suspeitas({"Pouteria caimito": _ficha("abieiro", "caimito")}, usos) == {}


def test_nome_mais_curto_que_so_diz_o_grupo_nao_e_suspeita():
    usos = {"ipe roxo de bola": {"Handroanthus impetiginosus": 11}, "ipe": {"Handroanthus impetiginosus": 69}}
    assert suspeitas({"Handroanthus impetiginosus": _ficha("ipê-roxo-de-bola", "ipê")}, usos) == {}


def test_nome_cientifico_como_principal_so_e_suspeita_se_ha_nome_popular_bem_usado():
    fichas = {"Calathea crotalifera": _ficha("Calathea crotalifera", "maraca")}
    assert suspeitas(fichas, {"maraca": {"Calathea crotalifera": 1}}) == {}
    assert suspeitas(fichas, {"maraca": {"Calathea crotalifera": 3}})["Calathea crotalifera"]["mais_usado"] == ["maraca", 3]
