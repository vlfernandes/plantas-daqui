import pytest

from nativas.catalogo import buscar_por_nome, construir_catalogo, especies_para_municipio, get_especie
from nativas.flora import load_native_species
from nativas.ibge import Municipio
from tests.conftest import FIX


def _db(tmp_path, municipios):
    db = tmp_path / "c.sqlite"
    construir_catalogo(load_native_species(FIX / "flora"), municipios, db)
    return db


def test_especies_por_municipio_multibioma(tmp_path):
    db = _db(tmp_path, [
        Municipio(3205309, "Vitória", "ES", ("Mata Atlântica",)),
        Municipio(2927408, "Salvador", "BA", ("Mata Atlântica", "Caatinga")),
    ])
    assert [e.id for e in especies_para_municipio(db, 3205309)] == [10560]
    assert [e.id for e in especies_para_municipio(db, 2927408)] == [901, 904]


def test_bioma_extra(tmp_path):
    db = _db(tmp_path, [Municipio(5003207, "Corumbá", "MS", ("Pantanal",))])
    assert especies_para_municipio(db, 5003207) == []
    assert [e.id for e in especies_para_municipio(db, 5003207, ["Cerrado"])] == [10560]


def test_municipio_desconhecido(tmp_path):
    db = _db(tmp_path, [])
    assert especies_para_municipio(db, 123) == []


@pytest.mark.parametrize("termo", ["pitanga", "PITANGA", "Pitánga", "eugenia", "uniflora"])
def test_busca_sem_acento_e_caixa(tmp_path, termo):
    db = _db(tmp_path, [])
    assert buscar_por_nome(db, termo)[0].id == 10560


def test_get_especie_ida_e_volta(tmp_path):
    db = _db(tmp_path, [])
    original = {e.id: e for e in load_native_species(FIX / "flora")}[10560]
    assert get_especie(db, 10560) == original
    assert get_especie(db, 999999) is None


def test_reconstruir_apaga_o_anterior(tmp_path):
    db = _db(tmp_path, [])
    construir_catalogo([], [], db)
    assert get_especie(db, 10560) is None


def _esp(i, nome, populares):
    from nativas.flora import Especie

    return Especie(i, nome, nome, "F", "Angiospermas", (), ("SP",), ("Mata Atlântica",), False, populares, "u")


def test_palavra_inteira_antes_de_prefixo(tmp_path):
    db = tmp_path / "c.sqlite"
    construir_catalogo([
        _esp(1, "Aristolochia gibertii", ("ipemi",)),
        _esp(2, "Handroanthus albus", ("ipê-amarelo",)),
        _esp(3, "Carapichea ipecacuanha", ()),
    ], [], db)
    assert [e.id for e in buscar_por_nome(db, "ipe")] == [2, 1, 3]


def test_especie_sem_estado_casa_so_pelo_bioma(tmp_path):
    db = _db(tmp_path, [
        Municipio(2611101, "Petrolina", "PE", ("Caatinga",)),
        Municipio(3205309, "Vitória", "ES", ("Mata Atlântica",)),
    ])
    assert 904 in [e.id for e in especies_para_municipio(db, 2611101)]
    assert 904 not in [e.id for e in especies_para_municipio(db, 3205309)]


def test_carrega_sinonimos():
    from nativas.flora import load_synonyms

    assert load_synonyms(FIX / "flora") == {10560: ["Eugenia brasiliana"]}


def test_busca_por_sinonimo_devolve_aceita(tmp_path):
    from nativas.flora import load_synonyms

    db = tmp_path / "c.sqlite"
    construir_catalogo(load_native_species(FIX / "flora"), [], db, sinonimos=load_synonyms(FIX / "flora"))
    assert [e.id for e in buscar_por_nome(db, "Eugenia brasiliana")] == [10560]
    assert get_especie(db, 36895) is None


def test_nomes_extra_entram_na_busca(tmp_path):
    db = tmp_path / "c.sqlite"
    construir_catalogo(load_native_species(FIX / "flora"), [], db, nomes_extra={10560: ["pitangueira-vermelha", "pitanga"]})
    assert [e.id for e in buscar_por_nome(db, "pitangueira vermelha")] == [10560]
    assert "pitangueira-vermelha" not in get_especie(db, 10560).nomes_populares  # extra não altera os dados da Flora


def test_nome_extra_de_especie_inexistente_ignorado(tmp_path):
    db = tmp_path / "c.sqlite"
    construir_catalogo(load_native_species(FIX / "flora"), [], db, nomes_extra={424242: ["fantasma"]})
    assert buscar_por_nome(db, "fantasma") == []


@pytest.mark.parametrize("termo", ["%", "_", "%%", "pit%", "p_tanga"])
def test_curingas_sao_literais(tmp_path, termo):
    db = _db(tmp_path, [])
    assert buscar_por_nome(db, termo) == []


def test_nome_aceito_exato_vem_antes_de_sinonimo_de_outra(tmp_path):
    db = tmp_path / "c.sqlite"
    construir_catalogo([_esp(1, "Myrcia nivea", ()), _esp(2, "Myrcia tomentosa", ())], [], db,
                       sinonimos={1: ["Myrcia tomentosa"]})
    assert [e.id for e in buscar_por_nome(db, "Myrcia tomentosa")] == [2, 1]


def test_especie_com_ficha_vem_antes_no_empate(tmp_path):
    db = tmp_path / "c.sqlite"
    construir_catalogo([_esp(1, "Aaa aaa", ("pitanga",)), _esp(2, "Zzz zzz", ("pitanga",))], [], db,
                       nomes_extra={2: ["pitangueira"]})
    assert [e.id for e in buscar_por_nome(db, "pitanga")][0] == 2


def test_sinonimo_com_lixo_ignorado(tmp_path):
    from nativas.flora import load_synonyms

    assert all("_" not in n for ns in load_synonyms(FIX / "flora").values() for n in ns)


def test_popular_de_sinonimo_forma_apelido_de_variedade(tmp_path):
    from nativas.flora import load_synonym_vernaculars

    assert load_synonym_vernaculars(FIX / "flora") == {10560: ["pitanga-do-mato"]}
    db = tmp_path / "c.sqlite"
    construir_catalogo(load_native_species(FIX / "flora"), [], db, variedades={10560: ["tropicana"]},
                       populares_de_sinonimos=load_synonym_vernaculars(FIX / "flora"))
    assert [e.id for e in buscar_por_nome(db, "pitanga do mato tropicana")] == [10560]
    assert [e.id for e in buscar_por_nome(db, "pitanga tropicana")] == [10560]


def test_homonimo_de_outra_especie_aceita_nao_e_sinonimo(tmp_path):
    """"Annona muricata Vell." é sinônimo de A. montana, mas "Annona muricata" é a graviola:
    sem o autor, o nome levaria à planta errada."""
    import csv
    import shutil

    from nativas.flora import load_synonym_vernaculars, load_synonyms

    shutil.copytree(FIX / "flora", tmp_path / "flora")
    taxon = tmp_path / "flora" / "taxon.txt"
    with taxon.open(encoding="utf-8") as f:
        campos = next(csv.reader(f, delimiter="\t"))
    linhas = [
        {"id": "99001", "taxonRank": "ESPECIE", "taxonomicStatus": "NOME_ACEITO", "genus": "Eugenia", "specificEpithet": "alheia"},
        {"id": "99002", "taxonRank": "ESPECIE", "taxonomicStatus": "SINONIMO", "genus": "Eugenia", "specificEpithet": "alheia",
         "acceptedNameUsageID": "10560"},
    ]
    with taxon.open("a", encoding="utf-8") as f:
        for linha in linhas:
            f.write("\t".join(linha.get(c, "") for c in campos) + "\n")
    with (tmp_path / "flora" / "vernacularname.txt").open("a", encoding="utf-8") as f:
        f.write("")
    assert load_synonyms(tmp_path / "flora") == {10560: ["Eugenia brasiliana"]}
    assert load_synonym_vernaculars(tmp_path / "flora") == load_synonym_vernaculars(FIX / "flora")


def test_catalogo_velho_e_recusado(tmp_path):
    from nativas.catalogo import conferir_catalogo, impressao_curadoria
    cur = tmp_path / "curadoria"
    (cur / "fichas").mkdir(parents=True)
    (cur / "biomas-extra.json").write_text("{}")
    (cur / "fichas" / "a.json").write_text('{"nome": "A"}')
    db = tmp_path / "c.sqlite"
    construir_catalogo([], [], db, {"curadoria": impressao_curadoria(cur)})
    conferir_catalogo(db, cur)
    (cur / "biomas-extra.json").write_text('{"1": 2}')
    with pytest.raises(ValueError, match="construir_catalogo.py"):
        conferir_catalogo(db, cur)


def test_catalogo_sem_impressao_e_recusado(tmp_path):
    from nativas.catalogo import conferir_catalogo
    db = tmp_path / "c.sqlite"
    construir_catalogo([], [], db)
    with pytest.raises(ValueError, match="construir_catalogo.py"):
        conferir_catalogo(db, tmp_path)
