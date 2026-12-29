"""Índice das fontes guardadas: em que página de cada documento está cada espécie nativa.

Os documentos ficam fora do git; o índice só traz nomes e números de página. Serve para escolher as próximas
fichas e para saber até onde cada fonte foi aproveitada (curadoria/fontes-lidas.md).

Uso: python scripts/indice_fontes.py --textos PASTA [--textos PASTA ...] [--pular ID ...]
Cada PASTA tem <id da fonte>.txt, com páginas marcadas por "=== página N ===".
Grava curadoria/pesquisa/indice-fontes.json.
"""
from __future__ import annotations

import argparse
import datetime
import json
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from collections import Counter, defaultdict
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from nativas.flora import load_synonyms  # noqa: E402

SAIDA = RAIZ / "curadoria" / "pesquisa" / "indice-fontes.json"
MARCA = re.compile(r"=== página (\d+) ===")
LUZ = re.compile(r"sol pleno|pleno sol|plena luz|meia[- ]sombra|ensolarad|toler\w+ (?:a|à|ao) (?:sombr|sol)|heli[oó]f[iíl]|"
                 r"umbr[oó]f|esci[oó]f|sombread|luminosidade|sol direto|full sun|partial shade|semi-?sombra|sol directo|"
                 r"requiere (?:luz|sombra)|tolera sombra|área aberta")
ALTURA = re.compile(r"\d ?m(?:etros)?\b(?! ?[²³2])")
PALAVRA = re.compile(r"[a-zà-ÿ]+(?:-[a-zà-ÿ]+)*")


def paginas(texto: str) -> list[tuple[int, str]]:
    partes = MARCA.split(texto)
    if len(partes) == 1:
        return [(1, texto)]
    return [(int(n), t) for n, t in zip(partes[1::2], partes[2::2])]


def achar(texto: str, nomes: dict[str, int]) -> dict[int, dict[int, int]]:
    """{espécie: {página: vezes}}; `nomes` leva o nome em minúsculas (aceito ou sinônimo) ao id da espécie."""
    achados: dict[int, Counter] = defaultdict(Counter)
    for n, pagina in paginas(texto):
        pagina = pagina.lower()
        vistos = Counter()
        # A quebra de linha com hífen pode ser do nome ("crista-\ngalli") ou só do papel ("odo-\nrata").
        for junta in ("", "-"):
            palavras = PALAVRA.findall(re.sub(r"-\s*\n\s*", junta, pagina))
            vistos |= Counter(i for a, b in zip(palavras, palavras[1:]) if (i := nomes.get(f"{a} {b}")))
        for i, vezes in vistos.items():
            achados[i][n] += vezes
    return {i: dict(c) for i, c in achados.items()}


def pistas(texto: str, nomes: dict[str, int], alcance: int = 900) -> dict[int, str]:
    """{espécie: "l", "a" ou "la"}: perto do nome há palavra de luz ("l") ou medida em metros ("a").

    É só pista de onde procurar; a frase pode falar de outra planta ou da mata."""
    achadas: dict[int, set[str]] = defaultdict(set)
    pags = paginas(texto)
    for k, (_, pagina) in enumerate(pags):
        seguinte = pags[k + 1][1][:alcance] if k + 1 < len(pags) else ""
        corrido = re.sub(r"\s+", " ", re.sub(r"-\s*\n\s*", "", pagina)).lower()
        tudo = corrido + " " + re.sub(r"\s+", " ", seguinte).lower()
        palavras = list(PALAVRA.finditer(corrido))
        for a, b in zip(palavras, palavras[1:]):
            if (i := nomes.get(f"{a[0]} {b[0]}")) and len(achadas[i]) < 2:
                perto = tudo[b.end():b.end() + alcance]
                achadas[i] |= {letra for letra, padrao in (("l", LUZ), ("a", ALTURA)) if padrao.search(perto)}
    return {i: "".join(sorted(v, reverse=True)) for i, v in achadas.items() if v}


def faixas(numeros: list[int]) -> str:
    grupos: list[list[int]] = []
    for n in sorted(numeros):
        if grupos and n == grupos[-1][-1] + 1:
            grupos[-1].append(n)
        else:
            grupos.append([n])
    return ", ".join(str(g[0]) if len(g) == 1 else f"{g[0]}-{g[-1]}" for g in grupos)


def nomes_da_flora(catalogo: list[dict], sinonimos: dict[int, list[str]]) -> dict[str, int]:
    nomes = {e["cientifico"].lower(): e["id"] for e in catalogo}
    ids = set(nomes.values())
    for i, lista in sinonimos.items():
        if i in ids:
            for nome in lista:
                nomes.setdefault(nome.lower(), i)
    return nomes


def carregar_catalogo(pasta: Path) -> list[dict]:
    return [e for p in sorted(pasta.glob("[0-9]*.json")) for e in json.loads(p.read_text(encoding="utf-8"))]


_nomes: dict[str, int] = {}


def _preparar(nomes: dict[str, int]) -> None:
    _nomes.update(nomes)


def _ler(arq: Path) -> tuple[str, int, int, dict[int, dict[int, int]], dict[int, str]]:
    texto = arq.read_text(encoding="utf-8", errors="ignore")
    pags = paginas(texto)
    return arq.stem, len(pags), sum(len(t.strip()) < 40 for _, t in pags), achar(texto, _nomes), pistas(texto, _nomes)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--textos", type=Path, action="append", required=True)
    ap.add_argument("--pular", nargs="*", default=["mma-portaria-1783-2026"], help="fontes que só listam nomes")
    ap.add_argument("--saida", type=Path, default=SAIDA)
    args = ap.parse_args()
    catalogo = carregar_catalogo(RAIZ / "site" / "dados" / "catalogo")
    nome_de = {e["id"]: e["cientifico"] for e in catalogo}
    nomes = nomes_da_flora(catalogo, load_synonyms(RAIZ / "data" / "raw" / "flora"))
    fontes, especies = {}, defaultdict(dict)
    arquivos: dict[str, Path] = {}
    for pasta in args.textos:
        for arq in sorted(pasta.glob("*.txt")):
            if arq.stem not in args.pular:
                arquivos.setdefault(arq.stem, arq)
    with ProcessPoolExecutor(4, initializer=_preparar, initargs=(nomes,)) as ex:
        for fonte, pags, vazias, achados, dicas in ex.map(_ler, arquivos.values(), chunksize=8):
            fontes[fonte] = {"paginas": pags, "sem_texto": vazias, "nativas": len(achados)}
            for i, onde in achados.items():
                especies[nome_de[i]][fonte] = [sum(onde.values()), faixas(list(onde)), dicas.get(i, "")]
    linhas = [f"{json.dumps(k, ensure_ascii=False)}: {json.dumps(dict(sorted(v.items())), ensure_ascii=False)}" for k, v in sorted(especies.items())]
    cab = [f"{json.dumps(k, ensure_ascii=False)}: {json.dumps(v)}" for k, v in sorted(fontes.items())]
    args.saida.write_text('{\n"feito_em": "' + datetime.date.today().isoformat() + '",\n"nota": "Por espécie e fonte: '
                          'quantas vezes o nome aparece, em que páginas do arquivo e se perto dele há pista de luz (l) ou de '
                          'altura (a). Feito por scripts/indice_fontes.py.",\n'
                          '"fontes": {\n' + ",\n".join(cab) + '\n},\n"especies": {\n' + ",\n".join(linhas) + "\n}\n}\n",
                          encoding="utf-8")
    print(len(fontes), "fontes,", len(especies), "espécies nativas citadas")
    return 0


if __name__ == "__main__":
    sys.exit(main())
