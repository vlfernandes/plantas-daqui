"""Gera o fixture que prende a normalização do site (site/src/lib/busca.ts) à do Python.

O site busca nos blocos `busca/<prefixo>.json`, cujos textos saem de `nativas.catalogo.normalizar`;
se o TS normalizar diferente, um termo cai no bloco errado ou não casa. Este teste grava a saída do
Python para casos difíceis em site/tests/fixtures/normalizar.json, e o vitest confere o TS contra ele.
"""
import json
from pathlib import Path

from nativas.catalogo import normalizar

FIXTURE = Path(__file__).resolve().parent.parent / "site" / "tests" / "fixtures" / "normalizar.json"

CASOS = [
    "Pitanga",
    "PITANGUEIRA",
    "  pitanga  ",
    "ipê-amarelo",
    "Ipê Amarelo",
    "açaí",
    "Açaí-do-Pará",
    "maçaranduba",
    "Sant'Ana",
    "pau-d'alho",
    "pau d’arco",
    "erva-de-são-joão",
    "Coração-de-Negro",
    "pinhão-manso",
    "araçá  -  boi",
    "Müller",
    "Eugenia uniflora L.",
    "Handroanthus chrysotrichus (Mart. ex DC.) Mattos",
    "Mimosa caesalpiniifolia Benth.",
    "jatobá 2",
    "1ª muda",
    "x Tabebuia",
    "Cattleya × hybrida",
    "ﬁgo",
    "ÀÁÂÃÄÅ àáâãäå",
    "ÇÑ çñ",
    "œuvre Æsir",
    "ß straße",
    "tab\tseparado\nnova linha",
    "espaço duro",
    "hífen–meia-risca—travessão",
    "Ø ø Ł ł",
    "",
    "-",
    "a-",
]


def test_grava_fixture_normalizar():
    dados = [{"entrada": c, "saida": normalizar(c)} for c in CASOS]
    FIXTURE.parent.mkdir(parents=True, exist_ok=True)
    FIXTURE.write_text(json.dumps(dados, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    assert json.loads(FIXTURE.read_text(encoding="utf-8")) == dados
    # sanidade do que o site espera do Python
    assert normalizar("Açaí-do-Pará") == "acai do para"
    assert normalizar("Sant'Ana") == "sant'ana"
