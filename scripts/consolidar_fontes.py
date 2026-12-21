"""Junta curadoria/fontes.d/*.yaml em fontes.yaml, mantendo só as fontes citadas por alguma ficha.

Uso: python scripts/consolidar_fontes.py [--curadoria curadoria] [--manter id1 id2 ...]
`--manter`: ids que ficam mesmo sem citação em ficha (ex.: flora-brasil, inaturalist).
Fontes citadas em curadoria/pesquisa/ também são mantidas.
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

import yaml

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from nativas.ficha import Ficha, carregar_fontes  # noqa: E402


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--curadoria", type=Path, default=RAIZ / "curadoria")
    ap.add_argument("--manter", nargs="*", default=["flora-brasil", "inaturalist", "mma-portaria-1783-2026"])
    args = ap.parse_args()
    cur = args.curadoria

    fontes = carregar_fontes(cur / "fontes.yaml")
    citadas: set[str] = set(args.manter)
    for arq in sorted((cur / "fichas").glob("*.json")):
        ficha = Ficha.model_validate_json(arq.read_text(encoding="utf-8"))
        citadas |= {c.fonte_id for campo in ficha.campos().values() for c in campo.citacoes}

    # fontes citadas pelas pesquisas (calcada.md, ameacadas.csv…) também ficam
    textos = " ".join(p.read_text(encoding="utf-8", errors="ignore") for p in (cur / "pesquisa").glob("**/*") if p.is_file()) \
        if (cur / "pesquisa").exists() else ""
    citadas |= {i for i in fontes if re.search(rf"(?<![\w-]){re.escape(i)}(?![\w-])", textos)}

    faltando = sorted(citadas - set(fontes) - set(args.manter))
    if faltando:
        print("ERRO: fichas citam fontes sem registro:", ", ".join(faltando))
        return 1
    manter = [f for i, f in fontes.items() if i in citadas]
    removidas = sorted(i for i in fontes if i not in citadas)
    dados = [f.model_dump(exclude_defaults=True) | {"ano": f.ano} for f in manter]
    (cur / "fontes.yaml").write_text(yaml.safe_dump(dados, allow_unicode=True, sort_keys=False, width=200), encoding="utf-8")
    for arq in (cur / "fontes.d").glob("*.yaml"):
        arq.unlink()
    print(f"fontes mantidas: {len(manter)} · removidas (não citadas): {', '.join(removidas) or '—'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
