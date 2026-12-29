from scripts.ler_imagens import LIDO, SEM_TEXTO, juntar, paginas, vazias

TEXTO = "capa\n=== página 1 ===\n" + "a" * 60 + "\n=== página 2 ===\n  12 \n=== página 3 ===\n"


def test_so_a_pagina_quase_vazia_e_tentada():
    assert vazias(TEXTO) == [2, 3]


def test_junta_o_que_leu_e_nao_mexe_no_resto():
    novo = juntar(TEXTO, {2: "Planta de sol pleno, com até dois metros de altura.", 3: ""})
    assert novo.startswith("capa\n=== página 1 ===\n" + "a" * 60)
    assert LIDO in paginas(novo)[2] and "sol pleno" in paginas(novo)[2]
    assert SEM_TEXTO in paginas(novo)[3]
    assert vazias(novo) == []


def test_o_pouco_que_havia_na_pagina_nao_se_perde():
    assert "12" in paginas(juntar(TEXTO, {2: "", 3: ""}))[2]
