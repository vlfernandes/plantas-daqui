import json

from scripts.montar_nomes import nomes_do_webambiente


def test_nomes_do_webambiente_vao_para_a_especie_aceita(tmp_path):
    arq = tmp_path / "nomes.json"
    arq.write_text(json.dumps({"especies": {"Acca sellowiana": ["goiaba-do-campo"], "Feijoa sellowiana": ["feijoa"],
                                            "Planta desconhecida": ["x"]}}), encoding="utf-8")
    ids = {"Acca sellowiana": 7, "Feijoa sellowiana": 7}
    assert nomes_do_webambiente(arq, ids) == {7: ["goiaba-do-campo", "feijoa"]}
