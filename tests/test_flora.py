import json
import shutil
from tests.conftest import FIX

from nativas.flora import load_native_species


def _por_id():
    return {e.id: e for e in load_native_species(FIX / "flora")}


def test_carrega_so_nativas_aceitas_vasculares():
    assert set(_por_id()) == {10560, 901, 904}


def test_campos_da_pitangueira():
    e = _por_id()[10560]
    assert e.nome == "Eugenia uniflora"
    assert e.nome_cientifico == "Eugenia uniflora L."
    assert e.familia == "Myrtaceae"
    assert e.grupo == "Angiospermas"
    assert e.formas_vida == ("Arbusto",)
    assert set(e.estados) == {"ES", "MS"}
    assert set(e.biomas) == {"Caatinga", "Cerrado", "Mata Atlântica", "Pampa"}
    assert e.endemica is False
    assert set(e.nomes_populares) == {"pitangueira", "pitanga"}
    assert e.url_flora.endswith("FB10560")


def test_estados_so_onde_e_nativa():
    e = _por_id()[901]
    assert e.estados == ("BA",)
    assert e.biomas == ("Caatinga",)
    assert e.endemica is True
    assert e.formas_vida == ()


def test_nativa_sem_estado_nao_guarda_uf_vazia():
    e = _por_id()[904]
    assert e.estados == ()
    assert e.biomas == ("Caatinga",)
    assert e.endemica is True


def _flora_com(tmp_path, dominio_da_especie):
    """Fixture + uma espécie (1) com uma variedade nativa (2), uma exótica (3) e uma forma sinônima (4)."""
    d = tmp_path / "flora"
    shutil.copytree(FIX / "flora", d)

    def juntar(arq, linhas):
        cab = (d / arq).read_text(encoding="utf-8").splitlines()[0].split("\t")
        with (d / arq).open("a", encoding="utf-8") as f:
            for l in linhas:
                f.write("\t".join(l.get(c, "") for c in cab) + "\n")

    base = {"kingdom": "Plantae", "genus": "Bauhinia", "specificEpithet": "forficata", "family": "Fabaceae",
            "higherClassification": "Flora;Angiospermas", "taxonomicStatus": "NOME_ACEITO"}
    juntar("taxon.txt", [{**base, "id": "1", "taxonRank": "ESPECIE"},
                         {**base, "id": "2", "taxonRank": "VARIEDADE", "parentNameUsageID": "1"},
                         {**base, "id": "3", "taxonRank": "SUB_ESPECIE", "parentNameUsageID": "1"},
                         {**base, "id": "4", "taxonRank": "FORMA", "parentNameUsageID": "1", "taxonomicStatus": "SINONIMO"}])
    juntar("distribution.txt", [
        {"id": i, "locationID": "BR-SP", "establishmentMeans": m,
         "occurrenceRemarks": json.dumps({"phytogeographicDomain": b}, ensure_ascii=False)}
        for i, m, b in (("1", "Nativa", dominio_da_especie), ("2", "Nativa", ["Pampa", "Mata Atlântica"]),
                        ("3", "Exótica", ["Cerrado"]), ("4", "Nativa", ["Caatinga"]))])
    return {e.id: e for e in load_native_species(d)}[1]


def test_especie_sem_bioma_fica_com_o_das_subespecies_nativas(tmp_path):
    assert _flora_com(tmp_path, []).biomas == ("Mata Atlântica", "Pampa")


def test_bioma_da_especie_nao_muda_com_as_subespecies(tmp_path):
    assert _flora_com(tmp_path, ["Cerrado"]).biomas == ("Cerrado",)


def test_nome_de_outra_lingua_nao_aparece_mas_fica_para_a_busca(tmp_path):
    import shutil

    from nativas.flora import load_foreign_vernaculars

    shutil.copytree(FIX / "flora", tmp_path / "flora")
    e = load_native_species(FIX / "flora")[0]
    with (tmp_path / "flora" / "vernacularname.txt").open("a", encoding="utf-8") as f:
        f.write(f"{e.id}\tBog Sage\tINGLES\t\n{e.id}\ttanas kuwe\tKAXINAWA\t\n")
    depois = next(x for x in load_native_species(tmp_path / "flora") if x.id == e.id)
    assert depois.nomes_populares == e.nomes_populares
    assert load_foreign_vernaculars(tmp_path / "flora")[e.id] == ["Bog Sage", "tanas kuwe"]
