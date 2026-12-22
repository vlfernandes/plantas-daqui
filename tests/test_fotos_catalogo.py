import importlib.util
import json
import sqlite3
from pathlib import Path

import httpx
import pytest

from nativas.fotos import criar_get_limitado

_spec = importlib.util.spec_from_file_location(
    "fotos_catalogo", Path(__file__).parent.parent / "scripts" / "fotos_catalogo.py")
fc = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(fc)


def banco(tmp_path, linhas):
    db = tmp_path / "c.sqlite"
    con = sqlite3.connect(db)
    con.execute("CREATE TABLE especie (id INTEGER, nome TEXT, nomes_populares TEXT)")
    con.executemany("INSERT INTO especie VALUES (?,?,?)", [(i, n, json.dumps(p)) for i, n, p in linhas])
    con.commit()
    con.close()
    return db


def foto(i, lic="cc-by"):
    return {"id": i, "license_code": lic, "medium_url": f"https://x/{i}/medium.jpg", "attribution": f"(c) a{i}"}


class FakeInat:
    """Responde à API do iNaturalist: cada nome vira um taxon com uma foto licenciada (ou proibida)."""
    def __init__(self, proibidas=()):
        self.urls, self.proibidas = [], set(proibidas)

    def __call__(self, url):
        self.urls.append(url)
        from urllib.parse import unquote
        if "/taxa?" in url:
            nome = unquote(url.split("q=")[1].split("&")[0])
            return {"results": [{"id": abs(hash(nome)) % 10**6, "name": nome}]}
        if "/observations" in url:
            return {"results": []}
        tid = int(url.split("/taxa/")[1].split("?")[0])
        lic = "cc-by-nc" if tid in self.proibidas else "cc-by"
        return {"results": [{"taxon_photos": [{"photo": foto(tid, lic)}]}]}


def rodar(tmp_path, db, saida, **kw):
    kw.setdefault("dormir", lambda s: None)
    return fc.processar(db, saida, curadas=kw.pop("curadas", set()), sinonimos={}, **kw)


def test_prioriza_nome_popular_e_pula_curadas(tmp_path):
    db = banco(tmp_path, [(1, "A a", []), (2, "B b", ["Bela"]), (3, "C c", ["Cat"]), (4, "D d", ["Dia"])])
    saida = tmp_path / "f.json"
    rodar(tmp_path, db, saida, curadas={3}, get_json=FakeInat(), limite=2, lote=10)
    feitos = json.loads(saida.read_text())["_feitos"]
    assert feitos == [2, 4]


def test_retoma_sem_refazer_ids_feitos(tmp_path):
    db = banco(tmp_path, [(i, f"G s{i}", ["p"]) for i in range(1, 5)])
    saida = tmp_path / "f.json"
    inat = FakeInat()
    rodar(tmp_path, db, saida, get_json=inat, limite=2, lote=10)
    n1 = len(inat.urls)
    inat2 = FakeInat()
    rodar(tmp_path, db, saida, get_json=inat2, limite=10, lote=10)
    dados = json.loads(saida.read_text())
    assert dados["_feitos"] == [1, 2, 3, 4]
    consultados = " ".join(inat2.urls)
    assert "s1" not in consultados and "s2" not in consultados and n1 > 0


def test_interrupcao_mantem_o_trabalho_feito(tmp_path):
    db = banco(tmp_path, [(i, f"G s{i}", ["p"]) for i in range(1, 6)])
    saida = tmp_path / "f.json"
    inat = FakeInat()

    def explode(url):
        if "s4" in url:
            raise KeyboardInterrupt
        return inat(url)

    try:
        rodar(tmp_path, db, saida, get_json=explode, limite=5, lote=2)
    except KeyboardInterrupt:
        pass
    assert json.loads(saida.read_text())["_feitos"] == [1, 2, 3]


def test_so_licencas_permitidas_e_sem_foto_vira_null(tmp_path):
    db = banco(tmp_path, [(1, "G s1", ["p"]), (2, "G s2", ["p"])])
    inat = FakeInat()
    # taxon id derivado do nome: descobre qual é proibido
    tid2 = inat(f"https://api.inaturalist.org/v1/taxa?q=G%20s2&rank=species")["results"][0]["id"]
    saida = tmp_path / "f.json"
    rodar(tmp_path, db, saida, get_json=FakeInat(proibidas={tid2}), limite=5, lote=5)
    dados = json.loads(saida.read_text())
    assert dados["1"]["licenca"] == "cc-by" and set(dados["1"]) == {"url", "autor", "licenca", "origem"}
    assert dados["2"] is None
    assert dados["_feitos"] == [1, 2]


def test_limitador_respeita_um_por_segundo():
    t = [0.0]
    dormidos = []

    def dormir(s):
        dormidos.append(s)
        t[0] += s

    get = criar_get_limitado(lambda url: {}, relogio=lambda: t[0], dormir=dormir)
    get("a")
    t[0] += 0.3
    get("b")
    assert dormidos == [pytest.approx(0.7)]


def erro_429(url):
    req = httpx.Request("GET", url)
    raise httpx.HTTPStatusError("429", request=req, response=httpx.Response(429, request=req))


def test_erro_http_nao_vira_sem_foto_e_para_a_rodada(tmp_path):
    db = banco(tmp_path, [(i, f"G s{i}", ["p"]) for i in range(1, 5)])
    saida = tmp_path / "f.json"
    inat = FakeInat()
    dormidos = []

    def get(url):
        if "s3" in url:
            erro_429(url)
        return inat(url)

    com, completa = rodar(tmp_path, db, saida, get_json=get, limite=10, lote=10, dormir=dormidos.append)
    dados = json.loads(saida.read_text())
    assert completa is False
    assert dados["_feitos"] == [1, 2] and "3" not in dados and "4" not in dados
    assert dormidos == [30.0, 120.0]


def test_erro_transitorio_e_repetido_com_sucesso(tmp_path):
    db = banco(tmp_path, [(1, "G s1", ["p"])])
    saida = tmp_path / "f.json"
    inat = FakeInat()
    falhas = [2]

    def get(url):
        if falhas[0]:
            falhas[0] -= 1
            raise httpx.ConnectTimeout("timeout")
        return inat(url)

    com, completa = rodar(tmp_path, db, saida, get_json=get, limite=1, lote=10)
    assert completa and com == 1 and json.loads(saida.read_text())["_feitos"] == [1]


def test_ctrl_c_mantem_o_que_foi_feito(tmp_path):
    db = banco(tmp_path, [(i, f"G s{i}", ["p"]) for i in range(1, 4)])
    saida = tmp_path / "f.json"
    inat = FakeInat()

    def get(url):
        if "s3" in url:
            raise KeyboardInterrupt
        return inat(url)

    with pytest.raises(KeyboardInterrupt):
        rodar(tmp_path, db, saida, get_json=get, limite=3, lote=100)
    assert json.loads(saida.read_text())["_feitos"] == [1, 2]


def test_refazer_sem_foto_so_reprocessa_nulos(tmp_path):
    db = banco(tmp_path, [(1, "G s1", ["p"]), (2, "G s2", ["p"]), (3, "G s3", ["p"])])
    saida = tmp_path / "f.json"
    saida.write_text(json.dumps({"1": foto_dict(), "2": None, "_feitos": [1, 2]}))
    inat = FakeInat()
    com, completa = rodar(tmp_path, db, saida, get_json=inat, refazer_sem_foto=True)
    dados = json.loads(saida.read_text())
    assert com == 1 and dados["2"]["licenca"] == "cc-by" and "3" not in dados
    assert dados["_feitos"] == [1, 2]
    assert "s1" not in " ".join(inat.urls) and "s3" not in " ".join(inat.urls)


def foto_dict():
    return {"url": "u", "autor": "a", "licenca": "cc0", "origem": "o"}


def test_rodada_grava_a_data_no_metadado(tmp_path):
    db = banco(tmp_path, [(1, "A a", ["Aa"])])
    saida = tmp_path / "fotos_catalogo.json"
    rodar(tmp_path, db, saida, get_json=FakeInat(), hoje=lambda: "2026-12-20")
    meta = json.loads((tmp_path / "fotos_catalogo_em.json").read_text())
    assert meta == {"atualizado_em": "2026-12-20"}
    # rodada sem nada pendente também conta: a lista foi conferida nesse dia
    rodar(tmp_path, db, saida, get_json=FakeInat(), hoje=lambda: "2026-12-21")
    assert json.loads((tmp_path / "fotos_catalogo_em.json").read_text())["atualizado_em"] == "2026-12-21"
