import json
import shutil
import subprocess
import sys
from pathlib import Path

import yaml

from tests.conftest import FIX

SCRIPT = Path(__file__).parent.parent / "scripts" / "consolidar_fontes.py"


def test_junta_fontes_d_e_remove_nao_citadas(tmp_path):
    cur = tmp_path / "curadoria"
    (cur / "fichas").mkdir(parents=True)
    (cur / "fontes.d").mkdir()
    shutil.copy(FIX / "fichas" / "boa.json", cur / "fichas" / "pitangueira.json")  # cita t1 e t2
    (cur / "fontes.yaml").write_text((FIX / "fontes.yaml").read_text(encoding="utf-8").split("- id: t2")[0], encoding="utf-8")
    t2 = "- id: t2\n  titulo: T2\n  autor: B\n  ano: null\n  url: https://exemplo.org/2\n  licenca: x\n"
    sobra = "- id: sobra\n  titulo: S\n  autor: C\n  ano: 2001\n  url: https://exemplo.org/s\n  licenca: x\n"
    (cur / "fontes.d" / "a.yaml").write_text(t2 + sobra, encoding="utf-8")
    r = subprocess.run([sys.executable, str(SCRIPT), "--curadoria", str(cur), "--manter", "inaturalist"],
                       capture_output=True, text=True)
    assert r.returncode == 0, r.stdout + r.stderr
    ids = [f["id"] for f in yaml.safe_load((cur / "fontes.yaml").read_text(encoding="utf-8"))]
    assert ids == ["t1", "t2"]
    assert list((cur / "fontes.d").glob("*.yaml")) == []
    assert "removidas (não citadas): sobra" in r.stdout


def test_mantem_fontes_citadas_nas_pesquisas(tmp_path):
    cur = tmp_path / "curadoria"
    (cur / "fichas").mkdir(parents=True)
    (cur / "fontes.d").mkdir()
    (cur / "pesquisa").mkdir()
    shutil.copy(FIX / "fichas" / "boa.json", cur / "fichas" / "pitangueira.json")
    shutil.copy(FIX / "fontes.yaml", cur / "fontes.yaml")
    (cur / "fontes.d" / "a.yaml").write_text(
        "- id: rio-norma\n  titulo: R\n  autor: C\n  ano: 2025\n  url: https://exemplo.org/r\n  licenca: x\n", encoding="utf-8")
    (cur / "pesquisa" / "calcada.md").write_text("Rio (`rio-norma`) diz 1,90 m.", encoding="utf-8")
    r = subprocess.run([sys.executable, str(SCRIPT), "--curadoria", str(cur)], capture_output=True, text=True)
    assert r.returncode == 0, r.stdout + r.stderr
    ids = [f["id"] for f in yaml.safe_load((cur / "fontes.yaml").read_text(encoding="utf-8"))]
    assert "rio-norma" in ids


def test_mantem_fonte_citada_so_numa_variedade(tmp_path):
    cur = tmp_path / "curadoria"
    (cur / "fichas").mkdir(parents=True)
    (cur / "fontes.d").mkdir()
    ficha = json.loads((FIX / "fichas" / "boa.json").read_text(encoding="utf-8"))
    ficha["variedades"] = [{"nome": "roxa", "citacoes": [{"fonte_id": "so-variedade", "local": "p. 1"}]}]
    (cur / "fichas" / "pitangueira.json").write_text(json.dumps(ficha), encoding="utf-8")
    shutil.copy(FIX / "fontes.yaml", cur / "fontes.yaml")
    (cur / "fontes.d" / "a.yaml").write_text(
        "- id: so-variedade\n  titulo: V\n  autor: C\n  ano: 2025\n  url: https://exemplo.org/v\n  licenca: x\n", encoding="utf-8")
    r = subprocess.run([sys.executable, str(SCRIPT), "--curadoria", str(cur)], capture_output=True, text=True)
    assert r.returncode == 0, r.stdout + r.stderr
    ids = [f["id"] for f in yaml.safe_load((cur / "fontes.yaml").read_text(encoding="utf-8"))]
    assert "so-variedade" in ids
