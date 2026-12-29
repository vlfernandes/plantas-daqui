import shutil
import subprocess
import sys
from pathlib import Path

from tests.conftest import FIX

SCRIPT = Path(__file__).parent.parent / "scripts" / "validar_fichas.py"


def _rodar(fichas_dir: Path):
    return subprocess.run(
        [sys.executable, str(SCRIPT), "--fichas", str(fichas_dir), "--fontes", str(FIX / "fontes.yaml")],
        capture_output=True, text=True,
    )


def test_tudo_valido_sai_zero(tmp_path):
    shutil.copy(FIX / "fichas" / "boa.json", tmp_path / "pitangueira.json")
    r = _rodar(tmp_path)
    assert r.returncode == 0, r.stdout + r.stderr
    assert "pitangueira.json: ok · curada · 2 sem_dados" in r.stdout


def test_invalida_sai_um(tmp_path):
    for nome in ("boa.json", "fonte_inexistente.json", "confirmado_uma_fonte.json"):
        shutil.copy(FIX / "fichas" / nome, tmp_path / nome)
    r = _rodar(tmp_path)
    assert r.returncode == 1
    assert "fonte_inexistente.json: ERRO" in r.stdout
    assert "confirmado_uma_fonte.json: ERRO" in r.stdout


def test_com_catalogo_pega_nome_errado(tmp_path):
    import json

    from nativas.catalogo import construir_catalogo
    from nativas.flora import load_native_species

    db = tmp_path / "c.sqlite"
    construir_catalogo(load_native_species(FIX / "flora"), [], db)
    fichas = tmp_path / "fichas"
    fichas.mkdir()
    d = json.loads((FIX / "fichas" / "boa.json").read_text(encoding="utf-8"))
    d["nome"] = "Eugenia uniflora L."
    (fichas / "pitangueira.json").write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    r = subprocess.run(
        [sys.executable, str(SCRIPT), "--fichas", str(fichas), "--fontes", str(FIX / "fontes.yaml"), "--catalogo", str(db)],
        capture_output=True, text=True,
    )
    assert r.returncode == 1
    assert "difere do catálogo" in r.stdout


def test_aviso_de_fonte_indisponivel_nao_falha(tmp_path):
    fontes = tmp_path / "fontes.yaml"
    fontes.write_text((FIX / "fontes.yaml").read_text(encoding="utf-8").replace(
        "licenca: CC-BY 4.0", "licenca: CC-BY 4.0\n  status: indisponivel"), encoding="utf-8")
    fichas = tmp_path / "fichas"
    fichas.mkdir()
    shutil.copy(FIX / "fichas" / "boa.json", fichas / "pitangueira.json")
    r = subprocess.run([sys.executable, str(SCRIPT), "--fichas", str(fichas), "--fontes", str(fontes)],
                       capture_output=True, text=True)
    assert r.returncode == 0, r.stdout + r.stderr
    assert "aviso: fonte indisponível citada: t1" in r.stdout


def test_fonte_fraca_so_conta_quando_nao_ha_melhor():
    from nativas.ficha import Campo, Citacao, Fonte, campos_de_fonte_fraca

    fontes = {i: Fonte(id=i, titulo="t", autor="a", url=u, licenca="l") for i, u in (
        ("utp", "https://tropical.theferns.info/viewtropical.php?id=1"), ("embrapa", "https://www.embrapa.br/doc.pdf"),
        ("parecido", "https://minhasaos.org/x"))}

    class F:
        def campos(self):
            cita = lambda *ids: Campo(valor=1, citacoes=[Citacao(fonte_id=i, local="p. 1") for i in ids], confianca="uma_fonte")
            return {"luz": cita("utp"), "solo": cita("utp", "embrapa"), "poda": cita("parecido"),
                    "rega": Campo(valor=None, citacoes=[], confianca="sem_dados")}

    assert campos_de_fonte_fraca(F(), fontes) == ["luz"]
