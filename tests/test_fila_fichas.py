from scripts.fila_fichas import motivo


def linha(**k):
    return {"foto": "sim", "fontes": 4, "luz": 2, "altura": 1, "forma": "Árvore", **k}


def test_motivo_diz_o_que_falta_primeiro():
    assert motivo(linha(foto="não")) == "sem foto livre"
    assert motivo(linha(foto="não procurada")) == "foto ainda não procurada"
    assert motivo(linha(luz=0)) == "nenhuma fonte lida fala da luz"
    assert motivo(linha(altura=0)) == "nenhuma fonte lida dá a altura"
    assert motivo(linha()) == "pronta para pesquisar"


def test_erva_nao_precisa_de_altura():
    assert motivo(linha(altura=0, forma="Erva")) == "pronta para pesquisar"
    assert motivo(linha(altura=0, forma="Arbusto/Erva")) == "nenhuma fonte lida dá a altura"


def test_origem_em_duvida_vem_antes_de_tudo():
    assert motivo(linha(nome="Ipomoea cairica", foto="não procurada")) == "origem em dúvida"
