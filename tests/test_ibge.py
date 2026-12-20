from nativas.ibge import combinar_biomas


def test_municipio_com_dois_biomas_predominante_primeiro():
    lista = [(3100203, "ABAETÉ", "Cerrado"), (3100203, "ABAETÉ", "Mata Atlântica")]
    pred = [(3100203, "Abaeté", "MG", "Mata Atlântica")]
    m = combinar_biomas(lista, pred)[3100203]
    assert m.biomas == ("Mata Atlântica", "Cerrado")
    assert (m.nome, m.uf) == ("Abaeté", "MG")


def test_municipio_so_no_csv():
    m = combinar_biomas([], [(5300108, "Brasília", "DF", "Cerrado")])[5300108]
    assert m.biomas == ("Cerrado",)


def test_demais_biomas_em_ordem_alfabetica():
    lista = [(1, "X", "Pantanal"), (1, "X", "Cerrado"), (1, "X", "Amazônia")]
    m = combinar_biomas(lista, [(1, "X", "MT", "Pantanal")])[1]
    assert m.biomas == ("Pantanal", "Amazônia", "Cerrado")


def test_csv_predominante_ignora_rodape(tmp_path):
    from nativas.ibge import ler_predominante

    p = tmp_path / "pred.csv"
    p.write_text(
        "﻿Geocódigo;Nome do município;Sigla da UF;Bioma predominante\n"
        "3550308;São Paulo;SP;Mata Atlântica\n"
        "--------;--------;--------;--------\n"
        "CAMPO;DESCRIÇÃO;;\n",
        encoding="utf-8",
    )
    assert ler_predominante(p) == [(3550308, "São Paulo", "SP", "Mata Atlântica")]
