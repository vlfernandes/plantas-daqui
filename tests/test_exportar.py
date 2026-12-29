import json
from dataclasses import replace
from pathlib import Path
from itertools import product

import pytest

from nativas.exportar import (calcada_exportada, exportar, indice_fontes, planta_completa, resumo_planta,
                              valor_fauna)
from nativas.ficha import Alerta, Campo, Ficha, Variedade, carregar_fontes, passa_calcada
from nativas.flora import Especie
from tests.conftest import FIX

RAIZ = Path(__file__).resolve().parent.parent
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


def _alertas(*tipos) -> Campo:
    return _uma([Alerta(tipo=t, texto="x") for t in tipos])


def test_espinhos_so_com_alerta():
    assert resumo_planta(_com(alertas=_alertas("outro", "espinhos")), ESPECIE, "x", {})["espinhos"] is True
    assert resumo_planta(_com(alertas=_alertas("alergia")), ESPECIE, "x", {})["espinhos"] is False
    assert resumo_planta(_com(alertas=SEM), ESPECIE, "x", {})["espinhos"] is False


def test_cresce_rapido_so_com_valor_rapido():
    def rapido(campo):
        return resumo_planta(_com(crescimento=campo), ESPECIE, "x", {})["cresce_rapido"]
    assert rapido(_uma("rapido")) is True
    assert [rapido(c) for c in (_uma("medio"), _uma("lento"), SEM)] == [False, False, False]


def test_cuidado_junta_os_alertas_e_a_toxicidade_para_pets():
    def cuidado(pets=SEM, *para):
        alertas = _uma([Alerta(tipo="outro", texto="x", para=list(p)) for p in para]) if para else SEM
        return resumo_planta(_com(pets=pets, alertas=alertas), ESPECIE, "x", {})["cuidado"]
    assert cuidado() == []
    assert cuidado(SEM, ("pessoas",)) == ["pessoas"]
    assert cuidado(SEM, ("remedio",)) == []
    assert cuidado(SEM, ("pets",), ("pessoas",)) == ["pessoas", "pets"]
    assert cuidado(_uma("toxica")) == ["pets"]
    assert cuidado(_uma("sem_relatos"), ()) == []


def test_alerta_so_leva_para_quando_tem():
    f = _com(alertas=_uma([Alerta(tipo="outro", texto="a", para=["pets"]), Alerta(tipo="espinhos", texto="b")]))
    fontes = {c.fonte_id: i for i, c in enumerate(f.citacoes())}
    assert planta_completa(f, ESPECIE, "x", fontes)["alertas"]["valor"] == [
        {"tipo": "outro", "texto": "a", "para": ["pets"]}, {"tipo": "espinhos", "texto": "b"}]


def test_beija_flor_separado_das_outras_aves():
    def aves(*v):
        r = resumo_planta(_com(aves=_uma(list(v)) if v else SEM), ESPECIE, "x", {})
        return r["aves"], r["beija_flor"], r["outras_aves"]
    assert aves() == (False, False, False)
    assert aves("Thalurania furcata", "Trochilidae (beija-flores)", "beija-flores") == (True, True, False)
    assert aves("Turdus rufiventris (sabiá-laranjeira)") == (True, False, True)
    assert aves("Cyanerpes cyaneus (saíra-beija-flor)") == (True, False, True)
    assert aves("sabiá", "Phaethornis pretrei") == (True, True, True)


def test_flor_leva_os_meses():
    assert resumo_planta(_com(floracao_meses=_uma([8, 9])), ESPECIE, "x", {})["flor"] == [8, 9]
    assert resumo_planta(_com(floracao_meses=SEM), ESPECIE, "x", {})["flor"] is None


def test_pets_listada_como_nao_toxica_passa_no_filtro():
    assert resumo_planta(_com(pets=_uma("nao_toxica")), ESPECIE, "x", {})["pets_sem_relatos"] is True


def test_so_existe_no_brasil_quando_a_flora_e_o_kew_concordam():
    # no Kew: Abarema acreana cresce também na Colômbia, Abarema diamantina só no Brasil; Eugenia uniflora não foi conferida
    for nome, flora, esperado in (("Abarema diamantina", True, True), ("Abarema diamantina", False, False),
                                  ("Abarema acreana", True, False), ("Eugenia uniflora", True, False)):
        f = _boa().model_copy(update={"nome": nome})
        assert resumo_planta(f, replace(ESPECIE, endemica=flora), "x", {})["endemica"] is esperado, nome


def test_pagina_sem_ficha_segue_a_mesma_conferencia_do_kew(tmp_path):
    db = _db(tmp_path, [replace(_esp(i, nome), endemica=True) for i, nome in ((1, "Abarema acreana"), (2, "Abarema diamantina"))])
    assert [e["endemica"] for e in especies_catalogo(db, {}, {})] == [False, True]


def test_todo_so_existe_no_brasil_do_site_foi_conferido_no_kew():
    especies = json.loads((RAIZ / "curadoria" / "pesquisa" / "endemismo.json").read_text(encoding="utf-8"))["especies"]
    dados = RAIZ / "site" / "dados"
    com_selo = [e["cientifico"] for arq in (dados / "curadas.json", *sorted((dados / "catalogo").glob("[0-9]*.json")))
                for e in json.loads(arq.read_text(encoding="utf-8")) if e["endemica"]]
    sem_conferir = [n for n in com_selo if especies.get(n) != []]
    assert com_selo and not sem_conferir, f"rode scripts/conferir_endemismo.py e exporte de novo: {sem_conferir[:10]}"


def test_nome_da_flora_igual_ao_principal_sem_acento_nao_se_repete():
    f = _boa().model_copy(update={"nome_popular_principal": "jerivá", "nomes_populares": None})
    e = replace(ESPECIE, nomes_populares=("jeriva", "mapatí", "mapati", "coco-baboso"))
    assert planta_completa(f, e, "x", {"t1": 0, "t2": 1})["nomes"] == ["jerivá", "mapatí", "coco-baboso"]


def test_ameacada_vem_da_portaria_e_nao_do_alerta():
    f = _com(alertas=_alertas("ameacada"))
    assert resumo_planta(f, ESPECIE, "x", {})["ameacada"] is None
    assert resumo_planta(f, ESPECIE, "x", {}, {"Eugenia uniflora": "VU"})["ameacada"] == "VU"
    # subespécie na lista não vale para a espécie
    assert resumo_planta(f, ESPECIE, "x", {}, {"Eugenia uniflora subsp. x": "EN"})["ameacada"] is None


@pytest.mark.parametrize("categoria", ["EX", "EW", "RE", "NT", "LC", "DD", ""])
def test_so_vu_en_cr_sao_ameacada(categoria):
    assert resumo_planta(_boa(), ESPECIE, "x", {}, {"Eugenia uniflora": categoria})["ameacada"] is None


def test_exportar_leva_a_categoria(tmp_path):
    _escrever(tmp_path, "a", _boa())
    exportar(tmp_path / "fichas", FIX / "fontes.yaml", tmp_path / "s", lambda i: ESPECIE, {"Eugenia uniflora": "EN"})
    for arq in ("curadas.json", "plantas/a.json"):
        d = json.loads((tmp_path / "s" / arq).read_text(encoding="utf-8"))
        assert (d[0] if isinstance(d, list) else d)["ameacada"] == "EN"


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
    assert set(fontes[0]) == {"id", "titulo", "autor", "ano", "url", "licenca", "lida"}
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


# ---- Task 2: catálogo, municípios e busca ----
from nativas.catalogo import construir_catalogo  # noqa: E402
from nativas.exportar import (blocos_busca, carregar_ameacadas, entradas_busca, especies_catalogo,  # noqa: E402
                              exportar_catalogo, municipios_exportados, slug_cientifico)
from nativas.ibge import Municipio as MunicipioIBGE  # noqa: E402


def _esp(i, nome, populares=(), biomas=("Cerrado",), estados=("SP",)):
    return Especie(id=i, nome=nome, nome_cientifico=f"{nome} L.", familia="Myrtaceae", grupo="Angiospermas",
                   formas_vida=("Árvore",), estados=estados, biomas=biomas, endemica=False,
                   nomes_populares=tuple(populares), url_flora=f"http://x/{i}")


def _db(tmp_path, especies, municipios=(), **kw):
    db = tmp_path / "c.sqlite"
    construir_catalogo(especies, list(municipios), db, **kw)
    return db


def test_slug_cientifico_unico():
    usados: set[str] = set()
    assert slug_cientifico("Eugenia uniflora", usados, 1) == "eugenia-uniflora"
    assert slug_cientifico("Eugenia uniflora", usados, 7) == "eugenia-uniflora-7"
    assert slug_cientifico("Eugenia  uniflora", usados, 9) == "eugenia-uniflora-9"
    assert usados == {"eugenia-uniflora", "eugenia-uniflora-7", "eugenia-uniflora-9"}


def test_ameacada_vem_da_lista(tmp_path):
    csv = tmp_path / "a.csv"
    csv.write_text("nome_cientifico,categoria,fonte_id\nAaa bbb,EN,f\n", encoding="utf-8")
    ameacadas = carregar_ameacadas(csv)
    db = _db(tmp_path, [_esp(1, "Aaa bbb"), _esp(2, "Ccc ddd")])
    por_id = {e["id"]: e for e in especies_catalogo(db, {}, ameacadas)}
    assert por_id[1]["ameacada"] == "EN"
    assert por_id[2]["ameacada"] is None


def test_curada_aponta_para_ficha(tmp_path):
    db = _db(tmp_path, [_esp(1, "Aaa bbb", ["pitanga"]), _esp(2, "Ccc ddd")])
    por_id = {e["id"]: e for e in especies_catalogo(db, {1: "pitanga-vermelha"}, {})}
    assert por_id[1]["curada"] == "pitanga-vermelha"
    assert por_id[2]["curada"] is None
    assert por_id[1]["slug"] == "aaa-bbb" and por_id[1]["cientifico"] == "Aaa bbb"
    assert por_id[1]["populares"] == ["pitanga"] and por_id[1]["foto"] is None
    assert set(por_id[1]) == {"id", "slug", "cientifico", "familia", "populares", "biomas", "estados",
                              "endemica", "ameacada", "url_flora", "curada", "foto"}


def test_foto_do_catalogo(tmp_path):
    foto = {"url": "u", "autor": "a", "licenca": "cc0", "origem": "o"}
    db = _db(tmp_path, [_esp(1, "Aaa bbb"), _esp(2, "Ccc ddd")])
    por_id = {e["id"]: e for e in especies_catalogo(db, {}, {}, {1: foto, 2: None})}
    assert por_id[1]["foto"] == foto and por_id[2]["foto"] is None


def test_municipio_biomas_em_ordem(tmp_path):
    muns = [MunicipioIBGE(2927408, "Salvador", "BA", ("Mata Atlântica", "Caatinga")),
            MunicipioIBGE(3205309, "Vitória", "ES", ("Mata Atlântica",))]
    db = _db(tmp_path, [_esp(1, "Aaa bbb")], muns)
    r = municipios_exportados(db, {2927408: (-12.9, -38.5), 3205309: (-20.3, -40.3)})
    assert r[0] == {"g": 2927408, "n": "Salvador", "uf": "BA", "b": ["Mata Atlântica", "Caatinga"],
                    "lat": -12.9, "lon": -38.5}
    with pytest.raises(ValueError, match="3205309"):
        municipios_exportados(db, {2927408: (-12.9, -38.5)})


def test_busca_curadas_primeiro_e_prefixo(tmp_path):
    db = _db(tmp_path, [_esp(1, "Pxx aaa", ["pitanga-roxa"]), _esp(2, "Eugenia uniflora", ["Pitanga", "pitangueira"])],
             sinonimos={2: ["Eugenia brasiliana"]})
    cat = especies_catalogo(db, {2: "pitanga"}, {})
    entradas = entradas_busca(db, cat)
    por_t = {(e["id"], e["t"]): e for e in entradas}
    assert por_t[(2, "pitanga")] == {"t": "pitanga", "id": 2, "s": "pitanga", "c": 1, "p": "Pitanga",
                                     "ci": "Eugenia uniflora"}
    assert por_t[(1, "pitanga roxa")]["s"] == "pxx-aaa" and por_t[(1, "pitanga roxa")]["c"] == 0
    assert (2, "eugenia brasiliana") in por_t and (2, "pitangueira") in por_t
    blocos = blocos_busca(entradas)
    assert [e["id"] for e in blocos["pi"]][0] == 2 and {e["c"] for e in blocos["pi"][:2]} == {1}
    assert all(e["t"][:2] == k for k, v in blocos.items() for e in v)
    assert [e["id"] for e in blocos["pi"]] == [2, 2, 1]


def test_busca_guarda_o_nome_com_acento_so_quando_difere(tmp_path):
    db = _db(tmp_path, [_esp(1, "Aaa bbb", ["Pitanga-sem-espinho", "Jabuticaba de folha grande", "Ipê", "pitanga"])])
    entradas = {e["t"]: e for e in entradas_busca(db, especies_catalogo(db, {}, {}))}
    assert entradas["ipe"]["n"] == "ipê"
    assert entradas["jabuticaba de folha grande"]["t"] == "jabuticaba de folha grande"
    assert "n" not in entradas["jabuticaba de folha grande"] and "n" not in entradas["pitanga"]
    assert entradas["pitanga sem espinho"]["n"] == "pitanga-sem-espinho"
    assert "n" not in entradas["aaa bbb"]


def test_blocos_busca_nome_de_arquivo_seguro():
    b = blocos_busca([{"t": "a.b", "id": 1, "s": "x", "c": 0, "p": "", "ci": "x"},
                      {"t": "é", "id": 2, "s": "y", "c": 0, "p": "", "ci": "y"}])
    assert set(b) == {"a_", "_"}


def test_exportar_catalogo_grava_arquivos(tmp_path):
    especies = [_esp(i, f"Gen sp{i}") for i in range(1, 6)]
    muns = [MunicipioIBGE(3205309, "Vitória", "ES", ("Mata Atlântica",))]
    db = _db(tmp_path, especies, muns)
    saida = tmp_path / "s"
    n = exportar_catalogo(db, {3: "gen-tres"}, {}, {3205309: (-20.3, -40.3)}, saida, tamanho_bloco=2)
    assert n == (5, 1)
    assert [e["id"] for e in json.loads((saida / "catalogo" / "0.json").read_text(encoding="utf-8"))] == [1, 2]
    indice = json.loads((saida / "catalogo" / "indice.json").read_text(encoding="utf-8"))
    assert indice["gen-sp5"] == 2 and indice["gen-sp1"] == 0
    assert json.loads((saida / "municipios.json").read_text(encoding="utf-8"))[0]["g"] == 3205309
    assert (saida / "busca" / "ge.json").exists()


def test_area_nao_municipal_e_descartada_e_outro_faltante_erra(tmp_path):
    muns = [MunicipioIBGE(3205309, "Vitória", "ES", ("Mata Atlântica",)),
            MunicipioIBGE(4300001, "Lagoa Mirim", "RS", ("Pampa",)),
            MunicipioIBGE(1100015, "Alta Floresta D'Oeste", "RO", ("Amazônia",))]
    db = _db(tmp_path, [_esp(1, "Aaa bbb")], muns)
    r = municipios_exportados(db, {3205309: (-20.3, -40.3), 1100015: (-11.9, -62.0)})
    assert [m["g"] for m in r] == [1100015, 3205309]
    with pytest.raises(ValueError, match="1100015"):
        municipios_exportados(db, {3205309: (-20.3, -40.3)})


# ---- fontes das regras do site (página Sobre) ----

def test_fontes_regras_resolve_ids_na_ordem_de_id():
    from nativas.exportar import fontes_regras
    lista = fontes_regras(FONTES, ["t2", "t1", "t2"])
    assert [f["id"] for f in lista] == ["t1", "t2"]
    assert set(lista[0]) == {"id", "titulo", "autor", "ano", "url", "licenca", "lida"}


def _troca(**k):
    c = [{"fonte_id": "t1", "local": "p. 1"}]
    return {"id": "x", "nome": "x", "outros_nomes": [], "cientifico": "X x", "origem": "Ásia", "papel": "cerca_viva",
            "origem_citacoes": c, "papel_citacoes": c, "por_que": None, "sem_ficha": [],
            "nativas": [{"slug": "a", "tipo": "papel", "texto": "t", "citacoes": c},
                        {"slug": "b", "tipo": "fonte", "texto": "t", "citacoes": [{"fonte_id": "t2", "local": ""}]}], **k}


def test_trocas_citacoes_por_indice_e_fonte_primeiro():
    from nativas.exportar import trocas_exportadas
    r = trocas_exportadas([_troca()], FONTES, {"a", "b"})
    assert [f["id"] for f in r["fontes"]] == ["t1", "t2"]
    [t] = r["trocas"]
    assert t["papel"]["valor"] == ["cerca_viva"] and "sem_ficha" not in t
    assert [(n["slug"], n["citacoes"][0]["fonte"]) for n in t["nativas"]] == [("b", 1), ("a", 0)]


@pytest.mark.parametrize("troca", [_troca(origem_citacoes=[]), _troca(nativas=[]), _troca(papel="outro"),
                                   _troca(por_que={"texto": "t", "citacoes": []}),
                                   _troca(papel_citacoes=[{"fonte_id": "nao-existe", "local": ""}])])
def test_trocas_sem_fonte_ou_papel_desconhecido_e_erro(troca):
    from nativas.exportar import trocas_exportadas
    with pytest.raises(ValueError):
        trocas_exportadas([troca], FONTES, {"a", "b"})


def test_trocas_nativa_sem_ficha_e_erro():
    from nativas.exportar import trocas_exportadas
    with pytest.raises(ValueError, match="ficha publicada"):
        trocas_exportadas([_troca()], FONTES, {"a"})


def test_fontes_regras_id_desconhecido_e_erro():
    from nativas.exportar import fontes_regras
    with pytest.raises(ValueError, match="nao-existe"):
        fontes_regras(FONTES, ["t1", "nao-existe"])


def test_exportar_fontes_regras_grava_arquivo(tmp_path):
    from nativas.exportar import exportar_fontes_regras
    n = exportar_fontes_regras(FIX / "fontes.yaml", tmp_path, ["t1"])
    assert n == 1
    assert [f["id"] for f in json.loads((tmp_path / "fontes-regras.json").read_text(encoding="utf-8"))] == ["t1"]


def test_fontes_das_regras_existem_no_registro_real():
    from nativas.exportar import FONTES_REGRAS, fontes_regras
    real = carregar_fontes(Path(__file__).resolve().parent.parent / "curadoria" / "fontes.yaml")
    ids = {f["id"] for f in fontes_regras(real, FONTES_REGRAS)}
    assert {"aspca-plantas", "msd-vet-plantas", "sp-arborizacao", "curitiba-pmau-2026"} <= ids


# ---- variedades conhecidas ----

def _com_variedades():
    return _com(variedades=[Variedade(**v) for v in [
        {"nome": "sabará", "nota": "fruta doce", "citacoes": [{"fonte_id": "t2", "local": "p. 9"}]},
        {"nome": "paulista", "citacoes": [{"fonte_id": "t1", "local": "p. 2"}, {"fonte_id": "t2", "local": "p. 3"}]},
    ]])


def test_variedades_exportadas_com_indices_de_fonte(tmp_path):
    _escrever(tmp_path, "a", _com_variedades())
    exportar(tmp_path / "fichas", FIX / "fontes.yaml", tmp_path / "s", lambda i: ESPECIE)
    ids = [f["id"] for f in json.loads((tmp_path / "s" / "fontes.json").read_text(encoding="utf-8"))]
    p = json.loads((tmp_path / "s" / "plantas" / "a.json").read_text(encoding="utf-8"))
    assert p["variedades"][0]["nome"] == "sabará" and p["variedades"][0]["nota"] == "fruta doce"
    assert p["variedades"][1]["nota"] is None
    assert [[ids[c["fonte"]], c["local"]] for c in p["variedades"][1]["citacoes"]] == [["t1", "p. 2"], ["t2", "p. 3"]]


def test_fonte_so_de_variedade_entra_em_fontes_json(tmp_path):
    d = _boa().model_dump(mode="json")
    for nome, campo in d.items():  # todos os campos citam só t1
        if isinstance(campo, dict) and "citacoes" in campo and campo["citacoes"]:
            campo["citacoes"] = [{"fonte_id": "t1", "local": "p. 1"}]
            campo["confianca"] = "uma_fonte"
    d["variedades"] = [{"nome": "sabará", "citacoes": [{"fonte_id": "t2", "local": "p. 9"}]}]
    f = Ficha.model_validate(d)
    assert {c.fonte_id for campo in f.campos().values() for c in campo.citacoes} == {"t1"}
    _escrever(tmp_path, "a", f)
    exportar(tmp_path / "fichas", FIX / "fontes.yaml", tmp_path / "s", lambda i: ESPECIE)
    ids = [x["id"] for x in json.loads((tmp_path / "s" / "fontes.json").read_text(encoding="utf-8"))]
    assert ids == ["t1", "t2"]


def test_variedade_com_fonte_inexistente_cita_a_ficha(tmp_path):
    f = _com(variedades=[Variedade(nome="x", citacoes=[{"fonte_id": "nao-existe", "local": "p. 1"}])])
    _escrever(tmp_path, "ficha-ruim", f)
    with pytest.raises(ValueError, match="ficha-ruim.*nao-existe"):
        exportar(tmp_path / "fichas", FIX / "fontes.yaml", tmp_path / "s", lambda i: ESPECIE)


def test_sem_variedades_nada_muda_na_planta():
    p = planta_completa(_boa(), ESPECIE, "a", {"t1": 0, "t2": 1})
    assert "variedades" not in p


def test_busca_acha_a_especie_pelo_nome_da_variedade(tmp_path):
    db = _db(tmp_path, [_esp(1, "Plinia cauliflora", ["jabuticaba"])],
             nomes_extra={1: ["jabuticabeira"]}, variedades={1: ["sabará"]})
    entradas = entradas_busca(db, especies_catalogo(db, {1: "jabuticabeira"}, {}))
    por_t = {e["t"]: e for e in entradas}
    assert por_t["sabara"]["id"] == 1 and por_t["sabara"]["n"] == "sabará" and por_t["sabara"]["s"] == "jabuticabeira"
    # o nome popular da Flora ("jabuticaba") também forma apelido, não só o da ficha
    assert por_t["jabuticaba sabara"]["n"] == "jabuticaba sabará" and por_t["jabuticaba sabara"]["id"] == 1
    assert por_t["jabuticabeira sabara"]["n"] == "jabuticabeira sabará"
    assert "n" not in por_t["jabuticabeira"]
    assert "sa" in blocos_busca(entradas)


def test_popular_so_do_sinonimo_acha_pela_variedade(tmp_path):
    # o "jabuticaba" da Flora está no sinônimo (como Plinia cauliflora), não na espécie aceita
    db = _db(tmp_path, [_esp(1, "Plinia peruviana", [])], nomes_extra={1: ["jabuticabeira"]},
             variedades={1: ["sabará"]}, populares_de_sinonimos={1: ["jabuticaba"]})
    por_t = {e["t"]: e for e in entradas_busca(db, especies_catalogo(db, {1: "jabuticabeira"}, {}))}
    assert por_t["jabuticaba sabara"]["id"] == 1 and por_t["jabuticaba sabara"]["n"] == "jabuticaba sabará"


def test_apelido_de_variedade_leva_o_nome_da_variedade(tmp_path):
    db = _db(tmp_path, [_esp(1, "Anacardium occidentale", ["caju"])], nomes_extra={1: ["cajueiro"]},
             variedades={1: ["BRS 189", "sabará"]})
    por_t = {e["t"]: e for e in entradas_busca(db, especies_catalogo(db, {1: "cajueiro"}, {}))}
    assert por_t["brs 189"]["v"] == "BRS 189" and por_t["caju brs 189"]["v"] == "BRS 189"
    assert por_t["cajueiro sabara"]["v"] == "sabará"
    assert all("v" not in por_t[t] for t in ("cajueiro", "caju", "anacardium occidentale"))


def test_variedade_com_nome_de_popular_nao_vira_variedade(tmp_path):
    # se o texto também é nome popular, ele vale como nome, não como variedade
    db = _db(tmp_path, [_esp(1, "Aaa bbb", ["pitanga roxa"])], nomes_extra={1: ["pitangueira"]},
             variedades={1: ["pitanga roxa"]})
    por_t = {e["t"]: e for e in entradas_busca(db, especies_catalogo(db, {1: "pitangueira"}, {}))}
    assert "v" not in por_t["pitanga roxa"]


def test_curada_mostra_o_popular_da_ficha(tmp_path):
    db = _db(tmp_path, [_esp(1, "Plinia peruviana", ["Plinia peruviana", "jaboticaba"]), _esp(2, "Ccc ddd", ["xixi"])],
             nomes_extra={1: ["jabuticabeira"]})
    cat = especies_catalogo(db, {1: "jabuticabeira"}, {})
    entradas = entradas_busca(db, cat, populares_curadas={1: "jabuticabeira"})
    assert {e["p"] for e in entradas if e["id"] == 1} == {"jabuticabeira"}
    assert {e["p"] for e in entradas if e["id"] == 2} == {"xixi"}  # sem ficha: o 1º popular da Flora
    # sem o mapa, continua o da Flora (compatível)
    assert {e["p"] for e in entradas_busca(db, cat) if e["id"] == 1} == {"Plinia peruviana"}


def test_popular_de_sinonimo_entra_na_busca_como_sinonimo(tmp_path):
    import sqlite3

    db = _db(tmp_path, [_esp(1, "Plinia peruviana", [])], nomes_extra={1: ["jabuticabeira"]},
             populares_de_sinonimos={1: ["jabuticaba", "Jabuticaba-açu"]})
    por_t = {e["t"]: e for e in entradas_busca(db, especies_catalogo(db, {1: "jabuticabeira"}, {}))}
    assert por_t["jabuticaba"]["id"] == 1 and "v" not in por_t["jabuticaba"]
    assert por_t["jabuticaba acu"]["n"] == "jabuticaba-açu"
    with sqlite3.connect(str(db)) as con:
        assert con.execute("SELECT peso FROM nome_busca WHERE texto = 'jabuticaba'").fetchone() == (3,)


def test_catalogo_antigo_pede_para_reconstruir(tmp_path):
    import sqlite3

    db = _db(tmp_path, [_esp(1, "Aaa bbb")])
    cat = especies_catalogo(db, {}, {})
    con = sqlite3.connect(str(db))
    con.executescript("ALTER TABLE nome_busca RENAME TO x; CREATE TABLE nome_busca AS SELECT especie_id, texto, peso FROM x;")
    con.commit()
    con.close()
    with pytest.raises(RuntimeError, match="construir_catalogo"):
        entradas_busca(db, cat)


def test_enderecos_de_ficha_nunca_se_perdem(tmp_path):
    """Ficha que deixa de estar completa sai do site, mas o endereço dela já foi compartilhado."""
    from nativas.exportar import registrar_enderecos

    registrar_enderecos(tmp_path, {"xique-xique": "xiquexique-gounellei", "ipe": "handroanthus-albus"})
    assert registrar_enderecos(tmp_path, {"ipe": "handroanthus-albus", "caju": "anacardium-occidentale"}) == 1
    assert json.loads((tmp_path / "enderecos-fichas.json").read_text(encoding="utf-8")) == {
        "caju": "anacardium-occidentale", "ipe": "handroanthus-albus", "xique-xique": "xiquexique-gounellei"}


def test_rega_quando_e_opcional_e_nao_conta_como_lacuna():
    from nativas.ficha import Ficha
    assert Ficha.model_fields["rega_quando"].default.confianca == "sem_dados"


def test_raiz_e_opcional_e_so_aceita_os_tres_valores():
    import pytest
    from pydantic import ValidationError
    from nativas.ficha import Campo, Ficha
    assert Ficha.model_fields["raiz"].default.confianca == "sem_dados"
    tipo = Ficha.model_fields["raiz"].annotation
    cit = [{"fonte_id": "t1", "local": "p. 1"}]
    assert tipo(valor="comportada", citacoes=cit, confianca="uma_fonte").valor == "comportada"
    with pytest.raises(ValidationError):
        tipo(valor="boa", citacoes=cit, confianca="uma_fonte")


def test_raiz_tipo_e_opcional_e_aceita_mais_de_um_tipo():
    import pytest
    from pydantic import ValidationError
    from nativas.ficha import Ficha
    campo = Ficha.model_fields["raiz_tipo"]
    assert campo.default.confianca == "sem_dados"
    cit = [{"fonte_id": "t1", "local": "p. 1"}]
    assert campo.annotation(valor=["pivotante", "superficial"], citacoes=cit, confianca="uma_fonte").valor == ["pivotante", "superficial"]
    with pytest.raises(ValidationError):
        campo.annotation(valor=["boa"], citacoes=cit, confianca="uma_fonte")
