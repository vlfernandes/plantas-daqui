import pytest
from pydantic import ValidationError

from nativas.ficha import Campo, Ficha, Foto, carregar_fontes, e_curada, passa_calcada, passa_filtro, validar_ficha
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


def test_ate_dez_fotos_sem_repetir():
    f = _ficha("boa.json")
    f.fotos = [Foto(url=f"u{i}", autor="a", licenca="cc0", origem=f"o{i}") for i in range(10)]
    assert validar_ficha(f, FONTES) == []
    f.fotos.append(f.fotos[0])
    assert validar_ficha(f, FONTES) == ["fotos demais: 11 (máximo 10)", "foto repetida"]


def test_sem_foto_nao_e_curada():
    f = _ficha("boa.json")
    f.fotos = []
    assert not e_curada(f)


SEM = Campo(valor=None, confianca="sem_dados")


@pytest.mark.parametrize(
    "tipo,obrigatorios,opcionais",
    [
        ("arvore", ["luz", "porte_m"], ["rega", "suporte"]),
        ("arbusto", ["luz", "porte_m"], ["rega", "suporte"]),
        ("palmeira", ["luz", "porte_m"], ["rega", "suporte"]),
        ("trepadeira", ["luz", "suporte"], ["rega", "porte_m"]),
        ("cacto_suculenta", ["luz"], ["rega", "porte_m", "suporte"]),
        ("erva", ["luz"], ["rega", "porte_m", "suporte"]),
    ],
)
def test_curada_depende_do_tipo(tipo, obrigatorios, opcionais):
    base = _ficha("boa.json")
    base.tipo = tipo
    base.suporte = Campo(valor=True, citacoes=[{"fonte_id": "t1", "local": "p. 4"}], confianca="uma_fonte")
    assert e_curada(base)
    for campo in obrigatorios:
        f = base.model_copy()
        setattr(f, campo, SEM)
        assert not e_curada(f), (tipo, campo)
    f = base.model_copy()
    for campo in opcionais:
        setattr(f, campo, SEM)
    assert e_curada(f), tipo


def test_suporte_padrao_sem_dados():
    assert _ficha("boa.json").suporte.confianca == "sem_dados"


def test_sem_dados_nunca_passa_filtro():
    f = _ficha("boa.json")
    assert passa_filtro(f, "pets_sem_relatos") and passa_calcada(f, tem_fio=False, largura_m=6.0)
    f.pets = Campo(valor=None, confianca="sem_dados")
    f.calcada = Campo(valor=None, confianca="sem_dados")
    assert not passa_filtro(f, "pets_sem_relatos")
    assert not passa_calcada(f, tem_fio=False, largura_m=6.0)


def test_filtros_por_valor():
    f = _ficha("boa.json")
    assert passa_filtro(f, "frutifera") and passa_filtro(f, "abelhas") and passa_filtro(f, "aves") and passa_filtro(f, "vaso")
    f.pets = Campo(valor="toxica", citacoes=[{"fonte_id": "t1", "local": "p. 2"}], confianca="uma_fonte")
    assert not passa_filtro(f, "pets_sem_relatos")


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


def _porte(f, m):
    f.porte_m = Campo(valor=m, citacoes=[{"fonte_id": "t1", "local": "p. 1"}], confianca="uma_fonte") if m else SEM
    return f


@pytest.mark.parametrize(
    "porte,tem_fio,largura,esperado",
    [
        (4.0, False, 1.80, False),  # < 1,90 m: nenhuma árvore (SP, Rio)
        (4.0, True, 2.0, True),     # pequeno serve com fio
        (8.0, True, 6.0, False),    # com fio, só pequeno (mesmo em calçada larga)
        (8.0, False, 2.5, False),   # estreita (< 3 m): só pequeno
        (8.0, False, 3.0, True),    # 3–5 m sem fio: até médio
        (12.0, False, 4.9, False),  # grande exige ≥ 5 m (Curitiba 2026)
        (12.0, False, 5.0, True),
        (5.0, False, 1.9, True),    # limites inclusivos
        (None, False, 6.0, False),  # porte desconhecido nunca passa
    ],
)
def test_calcada_por_fio_e_largura(porte, tem_fio, largura, esperado):
    f = _porte(_ficha("boa.json"), porte)
    assert passa_calcada(f, tem_fio=tem_fio, largura_m=largura) is esperado


def test_calcada_nao_recomendada_nunca_passa():
    f = _porte(_ficha("boa.json"), 4.0)
    f.calcada = Campo(valor="nao_recomendada", citacoes=[{"fonte_id": "t1", "local": "p. 1"}], confianca="uma_fonte")
    assert not passa_calcada(f, tem_fio=False, largura_m=6.0)


def test_tipo_obrigatorio():
    import json

    d = json.loads((FIX / "fichas" / "boa.json").read_text(encoding="utf-8"))
    del d["tipo"]
    with pytest.raises(ValidationError):
        Ficha.model_validate(d)


def _dados_boa():
    import json

    return json.loads((FIX / "fichas" / "boa.json").read_text(encoding="utf-8"))


def test_chave_desconhecida_rejeitada():
    d = _dados_boa()
    d["rgea"] = d.pop("rega")  # erro de digitação não pode sumir em silêncio
    with pytest.raises(ValidationError):
        Ficha.model_validate(d)


def test_chave_desconhecida_em_campo_rejeitada():
    d = _dados_boa()
    d["luz"]["confiança"] = "uma_fonte"
    with pytest.raises(ValidationError):
        Ficha.model_validate(d)


@pytest.mark.parametrize("meses", [[0], [13], [1, 12, 14]])
def test_meses_fora_de_1_a_12(meses):
    d = _dados_boa()
    d["floracao_meses"] = {"valor": meses, "citacoes": [{"fonte_id": "t1", "local": "p. 1"}], "confianca": "uma_fonte"}
    with pytest.raises(ValidationError):
        Ficha.model_validate(d)


@pytest.mark.parametrize("porte", [0, -1, 81])
def test_porte_fora_do_limite(porte):
    d = _dados_boa()
    d["porte_m"] = {"valor": porte, "citacoes": [{"fonte_id": "t1", "local": "p. 1"}], "confianca": "uma_fonte"}
    with pytest.raises(ValidationError):
        Ficha.model_validate(d)


def test_alertas():
    f = _ficha("boa.json")
    assert f.alertas.confianca == "sem_dados"
    d = _dados_boa()
    d["alertas"] = {
        "valor": [{"tipo": "ameacada", "texto": "Vulnerável (VU) na lista oficial"}],
        "citacoes": [{"fonte_id": "t1", "local": "anexo"}],
        "confianca": "uma_fonte",
    }
    assert Ficha.model_validate(d).alertas.valor[0].tipo == "ameacada"
    d["alertas"]["valor"][0]["tipo"] = "perigosa"
    with pytest.raises(ValidationError):
        Ficha.model_validate(d)


def test_aviso_fonte_indisponivel():
    from nativas.ficha import Fonte, avisos_ficha

    fontes = dict(FONTES)
    fontes["t1"] = Fonte(**{**FONTES["t1"].model_dump(), "status": "indisponivel"})
    f = _ficha("boa.json")
    assert validar_ficha(f, fontes) == []  # não é erro
    assert avisos_ficha(f, fontes) == ["fonte indisponível citada: t1"]
    assert avisos_ficha(f, FONTES) == []


def test_nomes_populares_das_fichas(tmp_path):
    import shutil

    from nativas.ficha import nomes_populares_das_fichas

    shutil.copy(FIX / "fichas" / "boa.json", tmp_path / "pitangueira.json")
    (tmp_path / "quebrada.json").write_text("{", encoding="utf-8")  # ficha inválida não derruba o catálogo
    assert nomes_populares_das_fichas(tmp_path) == {10560: ["pitangueira"]}


def test_sem_dados_ignora_suporte_fora_de_trepadeira():
    f = _ficha("boa.json")  # arbusto
    base = f.contar_sem_dados()
    f.tipo = "trepadeira"
    assert f.contar_sem_dados() == base + 1


def test_fonte_que_veta_fiacao_tira_do_filtro_com_fio():
    f = _porte(_ficha("boa.json"), 4.0)
    assert f.sob_fiacao.confianca == "sem_dados"
    assert passa_calcada(f, tem_fio=True, largura_m=2.0)
    f.sob_fiacao = Campo(valor=False, citacoes=[{"fonte_id": "t1", "local": "p. 9"}], confianca="uma_fonte")
    assert not passa_calcada(f, tem_fio=True, largura_m=2.0)
    assert passa_calcada(f, tem_fio=False, largura_m=2.0)


def test_alerta_invasora_no_brasil():
    d = _dados_boa()
    d["alertas"] = {"valor": [{"tipo": "invasora_no_brasil", "texto": "invade a Mata Atlântica"}],
                    "citacoes": [{"fonte_id": "t1", "local": "p. 1"}], "confianca": "uma_fonte"}
    assert Ficha.model_validate(d).alertas.valor[0].tipo == "invasora_no_brasil"


# ---- variedades conhecidas ----

def _com_variedades(variedades):
    d = _ficha("boa.json").model_dump(mode="json")
    d["variedades"] = variedades
    return d


def test_variedades_sao_opcionais():
    assert _ficha("boa.json").variedades is None


def test_variedade_com_citacao_vale():
    d = _com_variedades([{"nome": "sabará", "nota": "fruta doce", "citacoes": [{"fonte_id": "t1", "local": "p. 3"}]},
                         {"nome": "paulista", "citacoes": [{"fonte_id": "t2", "local": "p. 4"}]}])
    f = Ficha.model_validate(d)
    assert [v.nome for v in f.variedades] == ["sabará", "paulista"]
    assert f.variedades[1].nota is None
    assert validar_ficha(f, FONTES) == []


def test_variedade_sem_citacao_e_recusada():
    with pytest.raises(ValidationError):
        Ficha.model_validate(_com_variedades([{"nome": "sabará", "citacoes": []}]))
    with pytest.raises(ValidationError):
        Ficha.model_validate(_com_variedades([{"nome": "sabará"}]))


def test_variedade_sem_nome_ou_chave_estranha_e_recusada():
    cit = [{"fonte_id": "t1", "local": "p. 3"}]
    with pytest.raises(ValidationError):
        Ficha.model_validate(_com_variedades([{"nome": " ", "citacoes": cit}]))
    with pytest.raises(ValidationError):
        Ficha.model_validate(_com_variedades([{"nome": "x", "citacoes": cit, "extra": 1}]))


def test_citacao_de_variedade_com_fonte_desconhecida_e_apontada():
    f = Ficha.model_validate(_com_variedades([{"nome": "sabará", "citacoes": [{"fonte_id": "zzz", "local": "p. 1"}]}]))
    assert validar_ficha(f, FONTES) == ["citação para fonte desconhecida: zzz"]


def test_aviso_de_fonte_indisponivel_vale_para_variedade():
    from nativas.ficha import avisos_ficha

    f = Ficha.model_validate(_com_variedades([{"nome": "sabará", "citacoes": [{"fonte_id": "t2", "local": "p. 1"}]}]))
    fontes = {**FONTES, "t2": FONTES["t2"].model_copy(update={"status": "indisponivel"})}
    assert "fonte indisponível citada: t2" in avisos_ficha(f, fontes)


def test_variedades_repetidas_sao_recusadas():
    cit = [{"fonte_id": "t1", "local": "p. 3"}]
    with pytest.raises(ValidationError, match="repetida"):
        Ficha.model_validate(_com_variedades([{"nome": "Sabará", "citacoes": cit}, {"nome": " sabara ", "citacoes": cit}]))


def test_variedades_das_fichas(tmp_path):
    import json

    from nativas.ficha import variedades_das_fichas

    d = _com_variedades([{"nome": "Sabará", "citacoes": [{"fonte_id": "t1", "local": "p. 3"}]}])
    (tmp_path / "pitangueira.json").write_text(json.dumps(d), encoding="utf-8")
    (tmp_path / "quebrada.json").write_text("{", encoding="utf-8")
    assert variedades_das_fichas(tmp_path) == {10560: ["Sabará"]}


def test_apelidos_de_variedades():
    from nativas.ficha import apelidos_de_variedades

    # de cada popular (ficha + Flora): "<popular> <variedade>"; e a variedade sozinha; sem duplicar por texto normalizado
    assert apelidos_de_variedades(["jabuticabeira", "Jabuticaba", "jabuticabeira"], ["sabará"]) == [
        "jabuticabeira sabará", "Jabuticaba sabará", "sabará"]
    # variedade que já começa com um popular vale como está
    assert apelidos_de_variedades(["jabuticabeira", "jabuticaba"], ["Jabuticaba paulista", "sabará"]) == [
        "Jabuticaba paulista", "jabuticabeira sabará", "jabuticaba sabará", "sabará"]


def test_procurado_em_so_vale_em_campo_sem_dados():
    assert Campo(confianca="sem_dados", procurado_em="2026-12-28").procurado_em.isoformat() == "2026-12-28"
    with pytest.raises(ValidationError):
        Campo(valor="media", confianca="uma_fonte", citacoes=[{"fonte_id": "a", "local": "p. 1"}], procurado_em="2026-12-28")


def test_lacuna_aberta_e_a_que_ninguem_procurou_e_que_cabe_no_tipo():
    f = _ficha("boa.json").model_copy(update={"tipo": "erva", "rega": SEM, "poda": SEM, "calcada": SEM, "raiz": SEM, "suporte": SEM})
    assert {"rega", "poda"} <= set(f.lacunas_abertas())
    assert not {"calcada", "raiz", "suporte"} & set(f.lacunas_abertas())  # não se pergunta isso de erva
    f.rega = Campo(confianca="sem_dados", procurado_em="2026-12-28")
    assert "rega" not in f.lacunas_abertas()
    f.tipo = "arvore"
    assert {"calcada", "raiz"} <= set(f.lacunas_abertas())
