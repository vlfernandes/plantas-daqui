import json
import sqlite3
import subprocess

import pytest

from nativas.versoes import (data_biomas, data_malhas, data_primeira_aparicao, montar_versoes,
                             sem_data, versao_flora)


def _e(id, data, **kw):
    return {"id": id, "nome": id.upper(), "tipo": "baixada", "data": data, "url": f"https://x/{id}", **kw}


def test_montar_versoes_descarta_item_sem_data_e_mantem_ordem():
    saida = montar_versoes([_e("b", "2026-12-20"), _e("sem", None), _e("a", "2026-01-02", detalhe="v1")])
    assert [v["id"] for v in saida] == ["b", "a"]
    assert saida[1] == {"id": "a", "nome": "A", "tipo": "baixada", "data": "2026-01-02", "detalhe": "v1",
                        "url": "https://x/a"}
    assert "detalhe" not in saida[0]


def test_montar_versoes_data_deve_ser_iso():
    with pytest.raises(ValueError):
        montar_versoes([_e("a", "20/12/2026")])


@pytest.mark.parametrize("ruim", ["2026-12-20 lixo", "2026-12-2", "x2026-12-20", "2026-12-20T11:28"])
def test_montar_versoes_iso_vale_para_a_string_toda(ruim):
    with pytest.raises(ValueError):
        montar_versoes([_e("a", ruim)])


def test_montar_versoes_exige_tipo_conhecido():
    with pytest.raises(ValueError):
        montar_versoes([{**_e("a", "2026-12-20"), "tipo": "inventada"}])


def test_sem_data_lista_o_que_foi_descartado():
    assert sem_data([_e("a", "2026-12-20"), _e("b", None)]) == ["b"]


def test_montar_versoes_aceita_data_hora_e_corta_no_dia():
    assert montar_versoes([_e("a", "2026-12-20T11:28:36")])[0]["data"] == "2026-12-20"


def test_versao_flora_le_meta_e_pacote(tmp_path):
    db = tmp_path / "c.sqlite"
    con = sqlite3.connect(db)
    con.execute("create table meta(chave text, valor text)")
    con.execute("insert into meta values('flora_baixada_em','2026-12-20T11:28:36'),('flora_fonte','https://ipt/x')")
    con.commit()
    con.close()
    eml = tmp_path / "eml.xml"
    eml.write_text('<eml packageId="abc/v393.434" system="x">', encoding="utf-8")
    v = versao_flora(db, eml)
    assert v["data"] == "2026-12-20" and v["detalhe"] == "versão 393.434 do recurso"
    assert versao_flora(db, tmp_path / "nao.xml")["detalhe"] is None


def test_data_malhas_pega_a_mais_antiga(tmp_path):
    (tmp_path / "baixado_em.json").write_text(json.dumps(
        {"AC": {"baixado_em": "2026-12-22"}, "AL": {"baixado_em": "2026-12-21"}}), encoding="utf-8")
    assert data_malhas(tmp_path) == "2026-12-21"
    assert data_malhas(tmp_path / "vazio") is None


def test_data_biomas_le_data_de_criacao_do_metadado(tmp_path):
    (tmp_path / "lm_bioma_250.shp.xml").write_text("<Esri><CreaDate>20191001</CreaDate></Esri>", encoding="utf-8")
    assert data_biomas(tmp_path) == "2019-10-01"
    assert data_biomas(tmp_path / "x") is None


def test_data_primeira_aparicao_usa_historico_do_git(tmp_path):
    def git(*a):
        subprocess.run(["git", "-C", str(tmp_path), *a], check=True, capture_output=True)
    git("init", "-q")
    arq = tmp_path / "f.yaml"
    arq.write_text("- id: velho\n", encoding="utf-8")
    git("add", ".")
    git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "a", "--date=2026-12-20T10:00:00")
    arq.write_text("- id: velho\n- id: novo\n", encoding="utf-8")
    git("add", ".")
    git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "b", "--date=2026-12-21T10:00:00")
    assert data_primeira_aparicao(tmp_path, "novo", ["f.yaml"]) == "2026-12-21"
    assert data_primeira_aparicao(tmp_path, "velho", ["f.yaml"]) is not None
    assert data_primeira_aparicao(tmp_path, "nunca", ["f.yaml"]) is None


def test_data_primeira_aparicao_nao_confunde_ids_com_o_mesmo_prefixo(tmp_path):
    def git(*a):
        subprocess.run(["git", "-C", str(tmp_path), *a], check=True, capture_output=True)
    git("init", "-q")
    arq = tmp_path / "f.yaml"
    arq.write_text("- id: aspca-plantas-2\n", encoding="utf-8")
    git("add", ".")
    git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "a", "--date=2026-12-20T10:00:00")
    arq.write_text("- id: aspca-plantas-2\n- id: aspca-plantas\n", encoding="utf-8")
    git("add", ".")
    git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "b", "--date=2026-12-21T10:00:00")
    assert data_primeira_aparicao(tmp_path, "aspca-plantas", ["f.yaml"]) == "2026-12-21"
    assert data_primeira_aparicao(tmp_path, "aspca-plantas-2", ["f.yaml"]) == "2026-12-20"


def test_data_fotos_le_o_metadado_da_rodada(tmp_path, capsys):
    from nativas.versoes import data_fotos

    (tmp_path / "fotos_catalogo.json").write_text("{}")
    (tmp_path / "fotos_catalogo_em.json").write_text('{"atualizado_em": "2026-11-30"}')
    assert data_fotos(tmp_path) == "2026-11-30"
    assert "AVISO" not in capsys.readouterr().err


def test_data_fotos_sem_metadado_usa_a_data_do_arquivo_com_aviso(tmp_path, capsys):
    import datetime
    import os

    from nativas.versoes import data_fotos

    arq = tmp_path / "fotos_catalogo.json"
    arq.write_text("{}")
    t = datetime.datetime(2026, 10, 5, 12).timestamp()
    os.utime(arq, (t, t))
    assert data_fotos(tmp_path) == "2026-10-05"
    assert "AVISO" in capsys.readouterr().err
    arq.unlink()
    assert data_fotos(tmp_path) is None


def test_versao_do_kew_leva_o_dia_a_versao_e_a_licenca(tmp_path):
    from nativas.versoes import versao_kew
    (tmp_path / "e.json").write_text('{"versao": "2026-06-04", "lida_em": "2026-12-29", "especies": {}}', encoding="utf-8")
    v = versao_kew(tmp_path / "e.json")
    assert v["data"] == "2026-12-29" and v["detalhe"] == "versão de 04/06/2026, licença CC BY 3.0"
