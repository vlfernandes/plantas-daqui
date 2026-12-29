"""Lê as páginas que são só imagem e põe o texto delas nos .txt do acervo, para o índice achar.

O reconhecimento é o do macOS (scripts/ler_imagens.swift) e erra número e acento: na dúvida, olhe a página do PDF.
Uso: PYTHONPATH=. python scripts/ler_imagens.py --textos PASTA [--textos PASTA …] --pdfs PASTA --saida PASTA [--ids id …]
O texto completo sai em --saida/<id>.txt. Página sem nada para ler ganha a marca SEM_TEXTO e não é tentada de novo.
"""
from __future__ import annotations

import argparse
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
MARCA = re.compile(r"=== página (\d+) ===")
SEM_TEXTO = "[só imagem]"
LIDO = "[lido da imagem]"
MINIMO = 40


def paginas(texto: str) -> dict[int, str]:
    p = MARCA.split(texto)
    return {int(n): t for n, t in zip(p[1::2], p[2::2])}


def vazias(texto: str) -> list[int]:
    return [n for n, t in paginas(texto).items() if len(t.strip()) < MINIMO and SEM_TEXTO not in t]


def juntar(texto: str, lidas: dict[int, str]) -> str:
    """Troca o conteúdo das páginas tentadas; as outras ficam como estavam."""
    partes = MARCA.split(texto)
    for i in range(1, len(partes), 2):
        n = int(partes[i])
        if n in lidas:
            novo = lidas[n].strip()
            partes[i + 1] = f"\n{LIDO}\n{novo}\n" if len(novo) >= MINIMO else f"\n{SEM_TEXTO}\n{partes[i + 1].strip()}\n"
        partes[i] = f"=== página {n} ==="
    return "".join(partes)


def achar_pdf(id_: str, pastas: list[Path]) -> Path | None:
    for pasta in pastas:
        copias = sorted((pasta / id_).glob("*.pdf")) if (pasta / id_).is_dir() else []
        for p in [*copias[-1:], pasta / f"{id_}.pdf"]:
            if p.exists():
                return p
    return None


def ler(programa: Path, pdf: Path, quais: list[int], tmp: Path) -> dict[int, str]:
    saida = tmp / f"{pdf.stem}-{quais[0]}.txt"
    subprocess.run(["nice", "-n", "10", str(programa), str(pdf), str(saida), ",".join(map(str, quais))],
                   check=True, capture_output=True, timeout=1800)
    achadas = paginas(saida.read_text(encoding="utf-8"))
    return {n: achadas.get(n, "") for n in quais}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--textos", type=Path, action="append", required=True)
    ap.add_argument("--pdfs", type=Path, action="append", required=True, help="pasta com <id>/*.pdf ou <id>.pdf")
    ap.add_argument("--saida", type=Path, required=True)
    ap.add_argument("--ids", nargs="*")
    args = ap.parse_args()
    arquivos: dict[str, Path] = {}
    for pasta in args.textos:
        for arq in sorted(pasta.glob("*.txt")):
            if not args.ids or arq.stem in args.ids:
                arquivos.setdefault(arq.stem, arq)
    fila = []
    for id_, arq in arquivos.items():
        texto = arq.read_text(encoding="utf-8", errors="ignore")
        if quais := vazias(texto):
            if pdf := achar_pdf(id_, args.pdfs):
                fila.append((id_, texto, pdf, quais))
            else:
                print(f"{id_}: {len(quais)} páginas vazias e nenhum PDF")
    with tempfile.TemporaryDirectory() as t:
        programa = Path(t) / "ler_imagens"
        subprocess.run(["xcrun", "swiftc", "-O", str(RAIZ / "scripts" / "ler_imagens.swift"), "-o", str(programa)], check=True)

        def um(item: tuple[str, str, Path, list[int]]) -> None:
            id_, texto, pdf, quais = item
            try:
                lidas = ler(programa, pdf, quais, Path(t))
            except (subprocess.SubprocessError, OSError) as e:
                print(f"{id_}: ERRO {e}")
                return
            (args.saida / f"{id_}.txt").write_text(juntar(texto, lidas), encoding="utf-8")
            print(f"{id_}: {sum(len(v.strip()) >= MINIMO for v in lidas.values())} de {len(quais)} páginas com texto")

        with ThreadPoolExecutor(2) as ex:
            list(ex.map(um, fila))
    return 0


if __name__ == "__main__":
    sys.exit(main())
