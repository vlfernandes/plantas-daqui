import pytest

from nativas.kew import Kew

TAXON = """taxonid|family|genus|specificepithet|infraspecificepithet|scientfiicname|scientfiicnameauthorship|taxonrank|taxonomicstatus|acceptednameusageid
1|X|Aus|unus||Aus unus|Mart.|Species|Accepted|1
2|X|Aus|duo||Aus duo|Mart.|Species|Synonym|1
3|X|Aus|tres||Aus tres|(Vell.) Benth.|Species|Accepted|3
4|X|Aus|tres||Aus tres|Hook.|Species|Synonym|1
5|X|Aus|quatuor||Aus quatuor|Mart.|Species|Unplaced|
6|X|Aus|quinque||Aus quinque|Mart.|Species|Provisionally Accepted|
7|X|Aus|megapotamicus||Aus megapotamicus|(Spreng.) Dorr|Species|Accepted|7
8|X|Aus|glaziovii||Aus glaziovii|Benth.|Species|Accepted|8
9|X|Aus|unus|major|Aus unus var. major|Mart.|Variety|Accepted|9
"""
LUGARES = """coreid|locality|establishmentmeans|locationid|occurrencestatus|threatstatus
1|Brazil South||TDWG:BZS||
1|Paraguay||TDWG:PAR||
1|Bolivia||TDWG:BOL|Doubtful|
1|Portugal|introduced|TDWG:POR||
3|Brazil||TDWG:84||
6|Peru||TDWG:PER||
7|Brazil South||TDWG:BZS||
8|Uruguay||TDWG:URU||
"""


@pytest.fixture
def kew(tmp_path):
    (tmp_path / "wcvp_taxon.csv").write_text(TAXON, encoding="utf-8")
    (tmp_path / "wcvp_distribution.csv").write_text(LUGARES, encoding="utf-8")
    return Kew.ler(tmp_path, {"Aus"})


def test_lugares_de_fora_sem_os_introduzidos_e_com_os_duvidosos(kew):
    assert kew.fora_do_brasil("Aus unus", "Mart.") == ["Bolivia", "Paraguay"]


def test_so_no_brasil_e_lista_vazia(kew):
    assert kew.fora_do_brasil("Aus tres", "(Vell.) Benth.") == []


def test_sinonimo_vale_o_nome_aceito(kew):
    assert kew.fora_do_brasil("Aus duo", "Mart.") == ["Bolivia", "Paraguay"]


def test_mesmo_nome_de_dois_autores_vale_o_da_flora(kew):
    assert kew.fora_do_brasil("Aus tres", "Hook.") == ["Bolivia", "Paraguay"]
    assert kew.fora_do_brasil("Aus tres", "Outro") == []  # nenhum confere: o aceito


def test_sem_nome_ou_sem_lugar_no_kew_nao_ha_resposta(kew):
    assert kew.fora_do_brasil("Aus nullus", "Mart.") is None
    assert kew.fora_do_brasil("Bus unus", "Mart.") is None
    assert kew.fora_do_brasil("Aus quatuor", "Mart.") is None


def test_aceito_provisorio_usa_os_proprios_lugares(kew):
    assert kew.fora_do_brasil("Aus quinque", "Mart.") == ["Peru"]


def test_grafia_diferente_so_com_o_mesmo_autor_e_se_nao_for_outra_planta_da_flora(kew):
    assert kew.fora_do_brasil("Aus megapotanicus", "(Spreng.) Dorr") == []
    assert kew.fora_do_brasil("Aus glazioui", "Benth.") == ["Uruguay"]
    assert kew.fora_do_brasil("Aus glazioui", "Hook.") is None
    assert kew.fora_do_brasil("Aus glazioui", "Benth.", outras={"Aus glaziovii"}) is None
