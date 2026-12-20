"""Converte os PDFs de curadoria/biblioteca/ em .txt com marcadores de página.

Os agentes de curadoria procuram a espécie no .txt (grep) e citam a página
pelo marcador "=== página N ===". Uso: python scripts/pdf_para_texto.py
"""
from __future__ import annotations

from pathlib import Path

from pypdf import PdfReader

BIB = Path(__file__).resolve().parent.parent / "curadoria" / "biblioteca"


def main() -> None:
    for pdf in sorted(BIB.glob("*.pdf")):
        txt = pdf.with_suffix(".txt")
        if txt.exists() and txt.stat().st_mtime >= pdf.stat().st_mtime:
            continue
        leitor = PdfReader(str(pdf))
        partes = []
        for i, pagina in enumerate(leitor.pages, start=1):
            partes.append(f"\n=== página {i} ===\n{pagina.extract_text() or ''}")
        txt.write_text("".join(partes), encoding="utf-8")
        print(f"{pdf.name}: {len(leitor.pages)} páginas")


if __name__ == "__main__":
    main()
