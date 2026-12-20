import pytest
from pydantic import ValidationError

from nativas.ficha import Campo, Ficha, Foto, carregar_fontes, e_curada, passa_filtro, validar_ficha
from tests.conftest import FIX

FONTES = carregar_fontes(FIX / "fontes.yaml")


def _ficha(nome: str) -> Ficha:
    return Ficha.model_validate_json((FIX / "fichas" / nome).read_text(encoding="utf-8"))


def test_carrega_fontes():
    assert set(FONTES) == {"t1", "t2"}
    assert FONTES["t2"].ano is None


def test_confirmado_exige_duas_fontes():
    with pytest.raises(ValidationError):
        _ficha("confirmado_uma_fonte.json")


def test_fonte_inexistente():
    assert validar_ficha(_ficha("fonte_inexistente.json"), FONTES) == ["citação para fonte desconhecida: nao-existe"]


def test_boa_e_valida_e_curada():
    f = _ficha("boa.json")
    assert validar_ficha(f, FONTES) == []
    assert e_curada(f)


def test_sem_foto_nao_e_curada():
    f = _ficha("boa.json")
    f.fotos = []
    assert not e_curada(f)


@pytest.mark.parametrize("campo", ["porte_m", "luz", "rega"])
def test_sem_campo_obrigatorio_nao_e_curada(campo):
    f = _ficha("boa.json")
    setattr(f, campo, Campo(valor=None, confianca="sem_dados"))
    assert not e_curada(f)


def test_sem_dados_nunca_passa_filtro():
    f = _ficha("boa.json")
    assert passa_filtro(f, "seguro_pets") and passa_filtro(f, "calcada")
    f.pets = Campo(valor=None, confianca="sem_dados")
    f.calcada = Campo(valor=None, confianca="sem_dados")
    assert not passa_filtro(f, "seguro_pets")
    assert not passa_filtro(f, "calcada")


def test_filtros_por_valor():
    f = _ficha("boa.json")
    assert passa_filtro(f, "frutifera") and passa_filtro(f, "abelhas") and passa_filtro(f, "aves") and passa_filtro(f, "vaso")
    f.pets = Campo(valor="toxica", citacoes=[{"fonte_id": "t1", "local": "p. 2"}], confianca="uma_fonte")
    assert not passa_filtro(f, "seguro_pets")


def test_sem_dados_com_valor_e_invalido():
    with pytest.raises(ValidationError):
        Campo(valor="media", confianca="sem_dados")


def test_valor_sem_citacao_e_invalido():
    with pytest.raises(ValidationError):
        Campo(valor="media", confianca="uma_fonte")


def test_foto_com_licenca_nc_rejeitada():
    with pytest.raises(ValidationError):
        Foto(url="u", autor="a", licenca="cc-by-nc", origem="o")


def test_pets_nao_aceita_seguro():
    f = _ficha("boa.json").model_dump(mode="json")
    f["pets"]["valor"] = "seguro"
    with pytest.raises(ValidationError):
        Ficha.model_validate(f)


def _yaml(p, fid, url):
    p.write_text(f"- id: {fid}\n  titulo: T\n  autor: A\n  url: {url}\n  licenca: L\n", encoding="utf-8")


def test_fontes_d_somam_ao_registro(tmp_path):
    _yaml(tmp_path / "fontes.yaml", "base", "https://a")
    (tmp_path / "fontes.d").mkdir()
    _yaml(tmp_path / "fontes.d" / "pitangueira.yaml", "nova", "https://b")
    _yaml(tmp_path / "fontes.d" / "butia.yaml", "nova", "https://b")  # mesma fonte, dois agentes
    assert set(carregar_fontes(tmp_path / "fontes.yaml")) == {"base", "nova"}


def test_mesmo_id_com_url_diferente_e_erro(tmp_path):
    _yaml(tmp_path / "fontes.yaml", "x", "https://a")
    (tmp_path / "fontes.d").mkdir()
    _yaml(tmp_path / "fontes.d" / "y.yaml", "x", "https://outra")
    with pytest.raises(ValueError, match="x"):
        carregar_fontes(tmp_path / "fontes.yaml")


def test_confere_ficha_com_catalogo():
    from nativas.ficha import validar_contra_catalogo
    from nativas.flora import load_native_species

    pitanga = {e.id: e for e in load_native_species(FIX / "flora")}[10560]
    f = _ficha("boa.json")
    assert validar_contra_catalogo(f, pitanga) == []
    f.nome = "Eugenia uniflora L."
    assert validar_contra_catalogo(f, pitanga) == ["nome 'Eugenia uniflora L.' difere do catálogo: 'Eugenia uniflora'"]
    assert validar_contra_catalogo(f, None) == ["especie_id 10560 não existe no catálogo"]


def test_calcada_exige_porte_ate_6m():
    f = _ficha("boa.json")  # apta e porte 6.0
    assert passa_filtro(f, "calcada")
    f.porte_m = Campo(valor=12.0, citacoes=[{"fonte_id": "t1", "local": "p. 1"}], confianca="uma_fonte")
    assert not passa_filtro(f, "calcada")
    f.porte_m = Campo(valor=None, confianca="sem_dados")
    assert not passa_filtro(f, "calcada")
