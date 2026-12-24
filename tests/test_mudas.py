import json

import pytest

from nativas.mudas import carregar_mudas

BASE = {"publicar": True, "motivo": None, "nome": "Viveiro", "orgao": "Prefeitura", "uf": "SP", "municipio": "Zeta",
        "acao": ["vende", "doa"], "quem": None, "limite": "Até 2 mudas", "como": "Ir ao viveiro, (11) 3333-4444",
        "documentos": None, "onde": None, "aviso": None, "url": "https://x.sp.gov.br", "conferido_em": "2026-12-23"}


def _gravar(pasta, *programas):
    (pasta / "a.json").write_text(json.dumps({"programas": [{**BASE, **p} for p in programas]}), encoding="utf-8")


def test_so_os_publicaveis_com_o_estado_antes_das_cidades(tmp_path):
    _gravar(tmp_path, {}, {"municipio": "Água"}, {"municipio": None}, {"uf": "MG"}, {"publicar": False, "nome": "Não"})
    ps = carregar_mudas(tmp_path)
    assert [(p["uf"], p["municipio"]) for p in ps] == [("MG", "Zeta"), ("SP", None), ("SP", "Água"), ("SP", "Zeta")]
    assert ps[0]["acao"] == ["doa", "vende"]
    assert "motivo" not in ps[0]


@pytest.mark.parametrize("ruim", [{"uf": "XX"}, {"acao": []}, {"acao": ["empresta"]}, {"url": ""}, {"orgao": ""},
                                  {"como": "Ligar para 91234-5678"}, {"como": "viveiro@gmail.com"},
                                  {"conferido_em": "ontem"}])
def test_dado_ruim_e_erro(tmp_path, ruim):
    _gravar(tmp_path, ruim)
    with pytest.raises(ValueError):
        carregar_mudas(tmp_path)


def test_whatsapp_de_atendimento_do_orgao_passa(tmp_path):
    _gravar(tmp_path, {"como": "Pedir pelo WhatsApp da secretaria, (82) 91234-5678, e aguardar"})
    assert len(carregar_mudas(tmp_path)) == 1
