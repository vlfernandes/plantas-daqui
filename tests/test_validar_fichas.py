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
    assert "pitangueira.json: ok · curada · 1 sem_dados" in r.stdout


def test_invalida_sai_um(tmp_path):
    for nome in ("boa.json", "fonte_inexistente.json", "confirmado_uma_fonte.json"):
        shutil.copy(FIX / "fichas" / nome, tmp_path / nome)
    r = _rodar(tmp_path)
    assert r.returncode == 1
    assert "fonte_inexistente.json: ERRO" in r.stdout
    assert "confirmado_uma_fonte.json: ERRO" in r.stdout
