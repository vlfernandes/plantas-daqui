import json
from pathlib import Path
from itertools import product

import pytest

from nativas.exportar import (calcada_exportada, exportar, indice_fontes, planta_completa, resumo_planta,
                              valor_fauna)
from nativas.ficha import Campo, Ficha, carregar_fontes, passa_calcada
from nativas.flora import Especie
from tests.conftest import FIX

FONTES = carregar_fontes(FIX / "fontes.yaml")
ESPECIE = Especie(id=10560, nome="Eugenia uniflora", nome_cientifico="Eugenia uniflora L.", familia="Myrtaceae",
                  grupo="Angiospermas", formas_vida=("Arbusto",), estados=("SP", "RJ"),
                  biomas=("Cerrado", "Mata Atlântica"), endemica=False, nomes_populares=("pitanga",), url_flora="x")
SEM = Campo(valor=None, confianca="sem_dados")


def _boa() -> Ficha:
    return Ficha.model_validate_json((FIX / "fichas" / "boa.json").read_text(encoding="utf-8"))


def _com(**campos) -> Ficha:
    f = _boa()
    for nome, valor in campos.items():
        setattr(f, nome, valor)
    return f


def _uma(valor) -> Campo:
    return Campo(valor=valor, citacoes=[{"fonte_id": "t1", "local": "p. 1"}], confianca="uma_fonte")


def _porte(m: float) -> Ficha:
    return _com(porte_m=_uma(m), calcada=_uma("apta"), sob_fiacao=SEM)


def _escrever(pasta, nome: str, ficha: Ficha):
    (pasta / "fichas").mkdir(exist_ok=True)
    (pasta / "fichas" / f"{nome}.json").write_text(ficha.model_dump_json(), encoding="utf-8")


def test_so_curadas_entram(tmp_path):
    _escrever(tmp_path, "curada", _boa())
    _escrever(tmp_path, "sem-foto", _com(fotos=[]))
    exportar(tmp_path / "fichas", FIX / "fontes.yaml", tmp_path / "saida", lambda i: ESPECIE)
    curadas = json.loads((tmp_path / "saida" / "curadas.json").read_text(encoding="utf-8"))
    assert [p["slug"] for p in curadas] == ["curada"]
    assert not (tmp_path / "saida" / "plantas" / "sem-foto.json").exists()


@pytest.mark.parametrize(
    "ficha,esperado",
    [(_porte(4), (True, 1.9)), (_porte(8), (False, 3.0)), (_porte(12), (False, 5.0)),
     (_com(porte_m=_uma(4), calcada=_uma("apta"), sob_fiacao=_uma(False)), (False, 1.9))],
)
def test_calcada_exportada_igual_a_regra(ficha, esperado):
    assert calcada_exportada(ficha) == esperado
    fio_ok, largura_min = calcada_exportada(ficha)
    for tem_fio, largura in product((True, False), (1.5, 1.9, 2.5, 3, 4, 5, 6)):
        site = largura >= 1.90 and (fio_ok if tem_fio else largura_min is not None and largura >= largura_min)
        assert site == passa_calcada(ficha, tem_fio=tem_fio, largura_m=largura)


def test_calcada_sem_dados_nao_passa():
    assert calcada_exportada(_com(calcada=SEM)) == (False, None)


@pytest.mark.parametrize("pets", [_uma("toxica"), SEM])
def test_pets_so_sem_relatos(pets):
    r = resumo_planta(_com(pets=pets), ESPECIE, "x", {})
    assert r["pets_sem_relatos"] is False
    assert resumo_planta(_com(pets=_uma("sem_relatos")), ESPECIE, "x", {})["pets_sem_relatos"] is True


def test_valor_fauna():
    nada = _com(abelhas=SEM, aves=SEM, borboletas=SEM, frutifera=SEM)
    assert valor_fauna(nada) == 0
    assert valor_fauna(_com(abelhas=_uma(["x"]), aves=SEM, borboletas=SEM, frutifera=SEM)) == 2
    assert valor_fauna(_com(abelhas=SEM, aves=_uma(["x"]), borboletas=SEM, frutifera=SEM)) == 2
    assert valor_fauna(_com(abelhas=SEM, aves=SEM, borboletas=_uma(["x"]), frutifera=SEM)) == 1
    assert valor_fauna(_com(abelhas=SEM, aves=SEM, borboletas=SEM, frutifera=_uma(True))) == 1
    assert valor_fauna(_com(abelhas=SEM, aves=SEM, borboletas=SEM, frutifera=_uma(False))) == 0
    assert valor_fauna(_com(abelhas=_uma(["x"]), aves=_uma(["x"]), borboletas=_uma(["x"]), frutifera=_uma(True))) == 6


def test_resumo_campos_e_foto():
    r = resumo_planta(_boa(), ESPECIE, "pitangueira", {})
    assert r["slug"] == "pitangueira" and r["id"] == 10560
    assert r["popular"] == "pitangueira" and r["cientifico"] == "Eugenia uniflora"
    assert r["foto"]["url"] == "https://exemplo.org/f.jpg"
    assert r["luz"] == ["sol_pleno", "meia_sombra"]
    assert resumo_planta(_com(frutifera=SEM), ESPECIE, "x", {})["frutifera"] is None
    assert resumo_planta(_com(luz=SEM), ESPECIE, "x", {})["luz"] is None


def test_estados_e_biomas_do_catalogo():
    r = resumo_planta(_boa(), ESPECIE, "x", {})
    assert r["estados"] == ["SP", "RJ"] and r["biomas"] == ["Cerrado", "Mata Atlântica"]


def test_slug_da_ficha_e_o_nome_do_arquivo(tmp_path):
    _escrever(tmp_path, "nome-do-arquivo", _boa())
    exportar(tmp_path / "fichas", FIX / "fontes.yaml", tmp_path / "s", lambda i: ESPECIE)
    p = json.loads((tmp_path / "s" / "plantas" / "nome-do-arquivo.json").read_text(encoding="utf-8"))
    assert p["slug"] == "nome-do-arquivo" and p["fotos"] and "campos" in p and "alertas" in p


def test_citacoes_viram_indices(tmp_path):
    _escrever(tmp_path, "a", _boa())
    exportar(tmp_path / "fichas", FIX / "fontes.yaml", tmp_path / "s", lambda i: ESPECIE)
    fontes = json.loads((tmp_path / "s" / "fontes.json").read_text(encoding="utf-8"))
    ids = [f["id"] for f in fontes]
    assert ids == sorted(ids) and set(ids) <= {"t1", "t2"}
    assert set(fontes[0]) == {"id", "titulo", "autor", "ano", "url", "licenca"}
    p = json.loads((tmp_path / "s" / "plantas" / "a.json").read_text(encoding="utf-8"))
    original = _boa()
    for nome, campo in p["campos"].items():
        esperado = [c.fonte_id for c in getattr(original, nome).citacoes]
        assert [ids[c["fonte"]] for c in campo["citacoes"]] == esperado
    assert "alertas" not in p["campos"]


def test_fonte_inexistente_cita_o_nome_da_ficha(tmp_path):
    f = _com(pets=Campo(valor="toxica", citacoes=[{"fonte_id": "nao-existe", "local": "p"}], confianca="uma_fonte"))
    _escrever(tmp_path, "quebrada", f)
    with pytest.raises(ValueError, match="quebrada"):
        exportar(tmp_path / "fichas", FIX / "fontes.yaml", tmp_path / "s", lambda i: ESPECIE)


def test_indice_fontes_ordena_por_id():
    lista, idx = indice_fontes({"t2": FONTES["t2"], "t1": FONTES["t1"]})
    assert [f["id"] for f in lista] == ["t1", "t2"] and idx == {"t1": 0, "t2": 1}


def test_ordem_por_fauna_e_saida_deterministica(tmp_path):
    nada = dict(abelhas=SEM, aves=SEM, borboletas=SEM, frutifera=SEM)
    _escrever(tmp_path, "b-pouca", _com(nome_popular_principal="Beta", **nada))
    _escrever(tmp_path, "a-pouca", _com(nome_popular_principal="Alfa", **nada))
    _escrever(tmp_path, "z-muita", _boa())
    def rodar(saida):
        exportar(tmp_path / "fichas", FIX / "fontes.yaml", saida, lambda i: ESPECIE)
        return {p.relative_to(saida): p.read_bytes() for p in saida.rglob("*.json")}
    um, dois = rodar(tmp_path / "s1"), rodar(tmp_path / "s2")
    assert um == dois
    curadas = json.loads(um[Path("curadas.json")])
    assert [p["slug"] for p in curadas] == ["z-muita", "a-pouca", "b-pouca"]
