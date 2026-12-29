from scripts.indice_fontes import achar, faixas, pistas

NOMES = {"eugenia uniflora": 1, "erythrina crista-galli": 2, "stenocalyx uniflorus": 1, "cedrela odorata": 3}


def test_acha_a_especie_em_cada_pagina_pelo_nome_aceito_ou_sinonimo():
    texto = ("\n=== página 1 ===\nA pitangueira (Eugenia uniflora L.) e Stenocalyx uniflorus são a mesma planta."
             "\n=== página 2 ===\nNada aqui: Eugenia sp.\n=== página 3 ===\nEUGENIA\nUNIFLORA")
    assert achar(texto, NOMES) == {1: {1: 2, 3: 1}}


def test_junta_o_nome_quebrado_no_fim_da_linha_e_aceita_hifen_de_verdade():
    texto = "\n=== página 7 ===\nCedrela odo-\nrata e Erythrina crista-\ngalli; Erythrina crista-galli."
    assert achar(texto, NOMES) == {3: {7: 1}, 2: {7: 2}}


def test_texto_sem_marcador_vale_como_uma_pagina():
    assert achar("Cedrela odorata", NOMES) == {3: {1: 1}}


def test_faixas_de_paginas():
    assert faixas([12, 13, 14, 30, 41, 42]) == "12-14, 30, 41-42"


def test_pistas_de_luz_e_altura_perto_do_nome():
    texto = ("\n=== página 1 ===\nEugenia uniflora: cresce a pleno sol e chega a 6 m de altura."
             "\n=== página 2 ===\nCedrela odorata, 850 m² de área." + " x" * 600 + " meia-sombra")
    assert pistas(texto, NOMES) == {1: "la"}


def test_pista_que_continua_na_pagina_seguinte():
    texto = "\n=== página 4 ===\nCedrela odorata\n=== página 5 ===\nTolerância à sombra: não"
    assert pistas(texto, NOMES) == {3: "l"}
