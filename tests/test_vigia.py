"""Vigia de fontes: HTTP falso injetado, nenhum teste toca a rede."""
from __future__ import annotations

from nativas.vigia import (
    FonteVigiada,
    Mudanca,
    checar,
    comparar,
    fichas_afetadas,
    links_quebrados,
    normalizar_texto,
    relatorio,
)


class Resp:
    def __init__(self, status=200, texto="", headers=None):
        self.status_code = status
        self.text = texto
        self.content = texto.encode()
        self.headers = {k.lower(): v for k, v in (headers or {}).items()}


def get_falso(respostas):
    """respostas: {url: Resp | Exception}. Registra as chamadas em .chamadas."""
    chamadas = []

    def get(url, cabecalho=False):
        chamadas.append((url, cabecalho))
        r = respostas[url]
        if isinstance(r, Exception):
            raise r
        return r

    get.chamadas = chamadas
    return get


EML = '<eml:eml packageId="aacd816d-662c-49d2-ad1a-97e66e2a2908/v{v}" system="http://gbif.org">'


def test_ipt_le_a_versao_do_eml():
    f = FonteVigiada(id="flora-brasil", url="https://ipt/eml", metodo="ipt")
    assert checar(f, get_falso({"https://ipt/eml": Resp(texto=EML.format(v="393.434"))})) == {"versao": "393.434"}


def test_ipt_versao_nova_e_mudanca():
    f = FonteVigiada(id="flora-brasil", url="https://ipt/eml", metodo="ipt")
    nova = checar(f, get_falso({"https://ipt/eml": Resp(texto=EML.format(v="394.1"))}))
    m = comparar({"flora-brasil": {"versao": "393.434"}}, {"flora-brasil": nova})
    assert [(x.fonte_id, x.campo, x.antes, x.depois) for x in m] == [("flora-brasil", "versao", "393.434", "394.1")]


def test_ipt_sem_versao_no_eml_vira_erro():
    f = FonteVigiada(id="x", url="https://ipt/eml", metodo="ipt")
    assert "erro" in checar(f, get_falso({"https://ipt/eml": Resp(texto="<html>manutenção</html>")}))


def test_etag_igual_nao_e_mudanca_mesmo_com_data_diferente():
    antigo = {"pdf": {"etag": '"abc"', "modificado": "Mon, 01 Jan 2026 00:00:00 GMT"}}
    novo = {"pdf": {"etag": '"abc"', "modificado": "Tue, 02 Jan 2026 00:00:00 GMT"}}
    assert comparar(antigo, novo) == []


def test_etag_diferente_e_mudanca():
    m = comparar({"pdf": {"etag": '"a"'}}, {"pdf": {"etag": '"b"'}})
    assert [x.campo for x in m] == ["etag"]


def test_cabecalhos_usa_head_e_guarda_etag_e_modificado():
    url = "https://x/a.pdf"
    f = FonteVigiada(id="pdf", url=url, metodo="cabecalhos")
    get = get_falso({url: Resp(headers={"ETag": '"v1"', "Last-Modified": "Fri, 08 May 2026 18:17:09 GMT"})})
    assert checar(f, get) == {"etag": '"v1"', "modificado": "Fri, 08 May 2026 18:17:09 GMT"}
    assert get.chamadas == [(url, True)]


def test_cabecalhos_sem_validadores_cai_no_hash_do_arquivo():
    url = "https://x/a.pdf"
    f = FonteVigiada(id="pdf", url=url, metodo="cabecalhos")

    def get(u, cabecalho=False):
        return Resp(texto="") if cabecalho else Resp(texto="conteudo")

    m1 = checar(f, get)
    assert set(m1) == {"hash"}
    assert comparar({"pdf": m1}, {"pdf": checar(f, get)}) == []


def test_cabecalhos_head_recusado_tenta_get():
    url = "https://x/a.pdf"
    f = FonteVigiada(id="pdf", url=url, metodo="cabecalhos")

    def get(u, cabecalho=False):
        return Resp(405) if cabecalho else Resp(headers={"ETag": '"z"'})

    assert checar(f, get) == {"etag": '"z"'}


def test_pagina_so_com_data_e_hora_no_rodape_nao_conta():
    url = "https://x/p"
    f = FonteVigiada(id="p", url=url, metodo="pagina")
    a = "<html><body><main><h1>Lista</h1><p>Aloe</p></main><footer>Atualizado em 21/12/2026 às 10:15:02</footer></body></html>"
    b = "<html><body><main><h1>Lista</h1><p>Aloe</p></main><footer>Atualizado em 22/12/2026 às 09:00:44</footer></body></html>"
    ma, mb = checar(f, get_falso({url: Resp(texto=a)})), checar(f, get_falso({url: Resp(texto=b)}))
    assert ma == mb and "hash" in ma


def test_pagina_com_planta_nova_e_mudanca():
    url = "https://x/p"
    f = FonteVigiada(id="p", url=url, metodo="pagina")
    a = "<main><p>Aloe</p></main>"
    b = "<main><p>Aloe</p><p>Amaryllis</p></main>"
    ma, mb = checar(f, get_falso({url: Resp(texto=a)})), checar(f, get_falso({url: Resp(texto=b)}))
    assert [x.campo for x in comparar({"p": ma}, {"p": mb})] == ["hash"]


def test_normalizar_tira_script_estilo_espacos_e_datas():
    html = ("<html><head><style>.a{}</style><script>var t=1</script></head><body>"
            "<p>Olá   mundo</p><p>2026-12-22T10:00:00Z</p><p>Dec 22, 2026</p><p>© 2026</p></body></html>")
    assert normalizar_texto(html) == "Olá mundo"


def test_fonte_fora_do_ar_e_aviso_nao_mudanca():
    url = "https://x/p"
    f = FonteVigiada(id="p", url=url, metodo="pagina")
    for r in (Resp(503), ConnectionError("sem rede")):
        marca = checar(f, get_falso({url: r}))
        assert "erro" in marca
        assert comparar({"p": {"hash": "antigo"}}, {"p": marca}) == []


def test_fonte_nova_sem_estado_nao_e_mudanca():
    assert comparar({}, {"p": {"hash": "h"}}) == []


def test_comparar_mapeia_para_o_id_da_fonte_citada():
    m = comparar({"aspca-caes": {"hash": "a"}}, {"aspca-caes": {"hash": "b"}}, {"aspca-caes": "aspca-plantas"})
    assert m[0].fonte_id == "aspca-plantas"


FICHAS = {
    "abacaxi": {"pets": {"citacoes": [{"fonte_id": "aspca-plantas", "local": "x"}]},
                "variedades": [{"nome": "v", "citacoes": [{"fonte_id": "embrapa-x", "local": "y"}]}]},
    "ipe": {"calcada": {"citacoes": [{"fonte_id": "sp-arborizacao", "local": "z"}]}},
    "jabuticaba": {"pets": {"citacoes": [{"fonte_id": "aspca-plantas", "local": "x"}]}},
}
FONTES = [{"id": "aspca-plantas"}, {"id": "sp-arborizacao"}, {"id": "embrapa-x"}]


def test_fichas_afetadas_usa_as_citacoes_das_fichas():
    ms = [Mudanca("aspca-plantas", "aspca-plantas", "hash", "a", "b"),
          Mudanca("embrapa-x", "embrapa-x", "etag", "1", "2")]
    assert fichas_afetadas(ms, FONTES, FICHAS) == {
        "aspca-plantas": ["abacaxi", "jabuticaba"],
        "embrapa-x": ["abacaxi"],
    }


def test_fichas_afetadas_fonte_sem_citacao_vem_vazia():
    ms = [Mudanca("flora-brasil", "flora-brasil", "versao", "1", "2")]
    assert fichas_afetadas(ms, FONTES, FICHAS) == {"flora-brasil": []}


def test_links_lista_so_os_que_respondem_400_ou_mais():
    get = get_falso({
        "https://ok": Resp(200),
        "https://sumiu": Resp(404),
        "https://cai": ConnectionError("x"),
        "https://nao-head": Resp(405),
    })
    base = get

    def get2(url, cabecalho=False):
        if url == "https://nao-head" and not cabecalho:
            return Resp(200)  # HEAD recusado, GET ok
        return base(url, cabecalho)

    fontes = [{"id": i, "url": "https://" + i} for i in ("ok", "sumiu", "cai", "nao-head")]
    r = links_quebrados(fontes, get2)
    assert [(x["id"], x["status"]) for x in r] == [("sumiu", 404), ("cai", None)]


def test_relatorio_lista_mudancas_fichas_e_avisos():
    ms = [Mudanca("aspca-plantas", "aspca-plantas", "hash", "a", "b")]
    txt = relatorio(ms, {"aspca-plantas": ["abacaxi", "jabuticaba"]}, {"msd": "HTTP 503"}, [])
    assert "aspca-plantas" in txt and "abacaxi" in txt and "msd" in txt and "HTTP 503" in txt


# ---- CLI --------------------------------------------------------------------------------------------

import importlib.util
import json
from pathlib import Path

_spec = importlib.util.spec_from_file_location("vigiar_fontes", Path(__file__).parent.parent / "scripts" / "vigiar_fontes.py")
cli = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(cli)


def _montar(tmp_path, estado=None):
    cur = tmp_path / "curadoria"
    (cur / "fichas").mkdir(parents=True)
    (cur / "vigia.yaml").write_text(
        "fontes:\n  - {id: p, fonte: aspca-plantas, url: 'https://x/p', metodo: pagina}\n"
        "  - {id: q, url: 'https://x/q', metodo: pagina}\n", encoding="utf-8")
    (cur / "fichas" / "abacaxi.json").write_text(json.dumps(FICHAS["abacaxi"]), encoding="utf-8")
    fj = tmp_path / "fontes.json"
    fj.write_text(json.dumps(FONTES), encoding="utf-8")
    if estado is not None:
        (cur / "vigia-estado.json").write_text(json.dumps(estado), encoding="utf-8")
    return ["--curadoria", str(cur), "--fontes-json", str(fj)], cur


def _paginas(p="<main>A</main>", q="<main>Q</main>"):
    return get_falso({"https://x/p": Resp(texto=p), "https://x/q": Resp(texto=q)})


def test_cli_primeira_vez_grava_estado_e_sai_0(tmp_path, capsys):
    args, cur = _montar(tmp_path)
    assert cli.main(args + ["--gravar"], get=_paginas()) == 0
    assert set(json.loads((cur / "vigia-estado.json").read_text())) == {"p", "q"}


def test_cli_mudanca_sai_10_e_lista_fichas(tmp_path, capsys):
    args, cur = _montar(tmp_path)
    cli.main(args + ["--gravar"], get=_paginas())
    saida = tmp_path / "rel.md"
    assert cli.main(args + ["--saida", str(saida)], get=_paginas(p="<main>A nova</main>")) == 10
    assert "aspca-plantas" in saida.read_text() and "abacaxi" in saida.read_text()


def test_cli_sem_mudanca_sai_0_e_nao_regrava(tmp_path):
    args, cur = _montar(tmp_path)
    cli.main(args + ["--gravar"], get=_paginas())
    antes = (cur / "vigia-estado.json").read_text()
    assert cli.main(args, get=_paginas()) == 0
    assert (cur / "vigia-estado.json").read_text() == antes


def test_cli_fonte_fora_do_ar_e_aviso_e_nao_apaga_marca_antiga(tmp_path):
    args, cur = _montar(tmp_path)
    cli.main(args + ["--gravar"], get=_paginas())
    get = get_falso({"https://x/p": Resp(503), "https://x/q": Resp(texto="<main>Q</main>")})
    assert cli.main(args + ["--gravar"], get=get) == 0
    assert "hash" in json.loads((cur / "vigia-estado.json").read_text())["p"]


def test_cli_tudo_fora_do_ar_e_erro(tmp_path):
    args, _ = _montar(tmp_path)
    assert cli.main(args, get=get_falso({"https://x/p": Resp(500), "https://x/q": Resp(500)})) == 1


def test_cli_yaml_ausente_e_erro(tmp_path):
    assert cli.main(["--curadoria", str(tmp_path / "nada")], get=_paginas()) == 1


def test_cli_links_quebrados_sai_10(tmp_path):
    args, _ = _montar(tmp_path)
    cli.main(args + ["--gravar"], get=_paginas())
    get = get_falso({"https://x/p": Resp(texto="<main>A</main>"), "https://x/q": Resp(texto="<main>Q</main>"),
                     "https://aspca-plantas": Resp(404), "https://sp-arborizacao": Resp(200), "https://embrapa-x": Resp(200)})
    fj = Path(args[3])
    fj.write_text(json.dumps([{"id": i, "url": "https://" + i} for i in ("aspca-plantas", "sp-arborizacao", "embrapa-x")]))
    assert cli.main(args + ["--links"], get=get) == 10


def test_pagina_com_trecho_ignora_menu_e_avisa_se_o_trecho_sumir():
    url = "https://dou/p"
    f = FonteVigiada(id="p", url=url, metodo="pagina", desde="resolve:", ate="Este conteúdo não substitui")
    pagina = "<p>{menu}</p><p>resolve: Art. 1º {corpo}</p><p>Este conteúdo não substitui o certificado</p>"
    marca = lambda **k: checar(f, lambda u, c=False: Resp(texto=pagina.format(**k)))
    assert marca(menu="Menu", corpo="Araucaria EN") == marca(menu="Mega-menu", corpo="Araucaria EN")
    assert marca(menu="Menu", corpo="Araucaria EN") != marca(menu="Menu", corpo="Araucaria CR")
    assert "trecho" in checar(f, lambda u, c=False: Resp(texto="<p>em manutenção</p>"))["erro"]
