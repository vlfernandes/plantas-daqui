import pytest

from nativas.cep import CepInvalido, CepNaoEncontrado, cep_para_geocodigo, normalizar_cep


@pytest.mark.parametrize("entrada", ["01001-000", " 01001 000 ", "01.001-000", "01001000"])
def test_normaliza(entrada):
    assert normalizar_cep(entrada) == "01001000"


@pytest.mark.parametrize("entrada", ["0100100", "abc", "", "010010000"])
def test_cep_invalido(entrada):
    with pytest.raises(CepInvalido):
        normalizar_cep(entrada)


def test_cep_ok_chama_viacep_com_cep_normalizado():
    urls = []

    def fake(url):
        urls.append(url)
        return {"ibge": "3550308"}

    assert cep_para_geocodigo("01001-000", fake) == 3550308
    assert urls == ["https://viacep.com.br/ws/01001000/json/"]


@pytest.mark.parametrize("erro", [True, "true"])
def test_cep_nao_encontrado(erro):
    with pytest.raises(CepNaoEncontrado):
        cep_para_geocodigo("99999999", lambda url: {"erro": erro})


def test_cep_invalido_nao_chama_rede():
    def explode(url):
        raise AssertionError("não devia chamar a rede")

    with pytest.raises(CepInvalido):
        cep_para_geocodigo("123", explode)
