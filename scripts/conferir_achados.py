"""Confere os achados de nomes e variedades contra o texto das fontes que temos aqui.

Uso: python scripts/conferir_achados.py --biblioteca CAMINHO
Nome citado de um livro da biblioteca precisa aparecer na página citada (ou na vizinha); do RNC, no registro
citado. Grava curadoria/pesquisa/nomes-variedades/a-conferir.json com o que uma pessoa (ou agente) tem de abrir.
"""
from __future__ import annotations

import argparse
import csv
import json
import re
import sys
from collections import Counter
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from nativas.catalogo import normalizar  # noqa: E402

PASTA = RAIZ / "curadoria" / "pesquisa" / "nomes-variedades"


def compacto(texto: str) -> str:
    """Sem acento, espaço, hífen nem quebra de linha: compara mesmo com a hifenização do PDF."""
    return re.sub(r"[^a-z0-9]", "", normalizar(texto))


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--biblioteca", type=Path, required=True)
    bib = ap.parse_args().biblioteca
    livros: dict[str, dict[int, str]] = {}
    for f in bib.glob("*.txt"):
        partes = re.split(r"=== página (\d+) ===", f.read_text(encoding="utf-8", errors="replace"))
        livros[f.stem] = {int(n): compacto(t) for n, t in zip(partes[1::2], partes[2::2])}
    with (RAIZ / "data" / "raw" / "rnc.csv").open(encoding="utf-8-sig", newline="") as f:
        rnc = {r["Nº REGISTRO"].lstrip("0"): compacto(f"{r['CULTIVAR']} {r['NOME COMUM']}") for r in csv.DictReader(f)}

    def confere(nome: str, c: dict) -> str:
        chave, local = compacto(nome), c.get("local") or ""
        if c["fonte_id"] == "mapa-rnc-2026":
            regs = re.findall(r"\d{3,}", local)
            return "ok" if any(chave in rnc.get(r.lstrip("0"), "") for r in regs) else "nao_achei"
        if c["fonte_id"] in livros:
            paginas = livros[c["fonte_id"]]
            ns = []
            for a, b in re.findall(r"(\d+)(?:\s*[-–a]\s*(\d+))?", local):
                ns += range(int(a) - 1, min(int(b or a), int(a) + 30) + 2)
            texto = "".join(paginas.get(n, "") for n in dict.fromkeys(ns))
            return "ok" if chave in texto else "nao_achei"
        return "web"

    total: Counter = Counter()
    fila: dict[str, dict] = {}
    for f in sorted(PASTA.glob("lote-*-achados.json")):
        d = json.loads(f.read_text(encoding="utf-8"))
        for slug, e in d["especies"].items():
            for tipo in ("nomes", "variedades"):
                for x in e.get(tipo) or []:
                    r = [confere(x["nome"], c) for c in x["citacoes"]]
                    situacao = "ok" if "ok" in r else "web" if "web" in r else "nao_achei"
                    total[(tipo, situacao)] += 1
                    if situacao != "ok":
                        fila.setdefault(f.name[5:7], {}).setdefault(slug, []).append(
                            {"tipo": tipo, "situacao": situacao, **x})
    (PASTA / "a-conferir.json").write_text(json.dumps(fila, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    for k, n in sorted(total.items()):
        print(*k, n)


if __name__ == "__main__":
    main()
