"""Nomes principais que merecem ser olhados: mais ligados a outra planta, ou bem menos usados que outro nome da mesma.

Conta, nas fontes guardadas, a que espécie cada nome popular aparece colado (a mais perto, até 60 letras).
É pista, não decisão: a regra está em REGRAS.md, parte 8, e quem escolhe o nome abre as fontes.

Uso: python scripts/conferir_nomes.py --textos PASTA [--textos PASTA ...]
Grava curadoria/pesquisa/nomes-uso.json.
"""
from __future__ import annotations

import argparse
import datetime
import json
import re
import sys
import unicodedata
from bisect import bisect_left
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from nativas.flora import _linhas, load_synonyms  # noqa: E402

SAIDA = RAIZ / "curadoria" / "pesquisa" / "nomes-uso.json"
ALCANCE = 60  # letras entre o nome popular e o científico
MAIOR = 6  # palavras do nome popular mais longo
PALAVRA = re.compile(r"[a-z]+")


def simples(texto: str) -> str:
    """Minúsculas, sem acento, só letras e espaços: "Pau-d'Arco" vira "pau d arco"."""
    sem = "".join(c for c in unicodedata.normalize("NFKD", texto) if not unicodedata.combining(c))
    return " ".join(PALAVRA.findall(sem.lower()))


def nomes_do_texto(texto: str, cientificos: dict[str, str], nomes: set[str]) -> set[tuple[str, str]]:
    """{(nome popular, espécie)}: cada nome popular vai para a espécie escrita mais perto dele."""
    sem = "".join(c for c in unicodedata.normalize("NFKD", texto) if not unicodedata.combining(c)).lower()
    pal = [(m.start(), m.end(), m[0]) for m in PALAVRA.finditer(sem)]
    esp = [(a[0], b[1], cientificos[k]) for a, b in zip(pal, pal[1:]) if (k := f"{a[2]} {b[2]}") in cientificos]
    if not esp:
        return set()
    comeca = {n.split()[0] for n in nomes}
    inicios, achados, i = [e[0] for e in esp], set(), 0
    while i < len(pal):
        passo = 1
        if pal[i][2] in comeca:
            for k in range(min(MAIOR, len(pal) - i), 0, -1):  # o nome mais comprido ganha
                nome = " ".join(p[2] for p in pal[i:i + k])
                if nome not in nomes:
                    continue
                ini, fim = pal[i][0], pal[i + k - 1][1]
                j = bisect_left(inicios, ini)
                perto = [(max(0, e[0] - fim, ini - e[1]), e[2]) for e in esp[max(0, j - 1):j + 1]]
                dist, especie = min(perto)
                if dist <= ALCANCE:
                    achados.add((nome, especie))
                passo = k
                break
        i += passo
    return achados


def suspeitas(fichas: dict[str, dict], usos: dict[str, dict[str, int]]) -> dict[str, dict]:
    """O que olhar em cada ficha: `de_outra` (o nome é mais usado em outra planta) e `mais_usado` (outro nome dela)."""
    saida = {}
    for especie, f in fichas.items():
        principal, dela = simples(f["principal"]), set(simples(especie).split())
        for s in f.get("sinonimos", []):
            dela |= set(simples(s).split())
        meu, r = usos.get(principal, {}).get(especie, 0), {}
        outra = max(((v, e) for e, v in usos.get(principal, {}).items() if e != especie), default=(0, ""))
        if outra[0] >= 2 and outra[0] > meu:
            r["de_outra"] = [outra[1], outra[0]]
        eh_cientifico = principal == simples(especie)
        candidatos = []
        for n in f["nomes"]:
            k = simples(n)
            # epíteto não é nome popular; pedaço do principal ("ipê") só diz o grupo
            if not k or k in dela or k == principal or f" {k} " in f" {principal} ":
                continue
            candidatos.append((usos.get(k, {}).get(especie, 0), n))
        vezes, nome = max(candidatos, default=(0, ""))
        if vezes >= 3 and (eh_cientifico or vezes >= 2 * max(meu, 1)):
            r["mais_usado"] = [nome, vezes]
        if r:
            saida[especie] = {"principal": f["principal"], "vezes": meu, **r}
    return saida


def carregar_cientificos(flora: Path) -> dict[str, str]:
    """{nome científico em letras simples: nome aceito}, com as plantas de fora que a Flora também registra."""
    aceitos = {int(r["id"]): f"{r['genus']} {r['specificEpithet']}" for r in _linhas(flora / "taxon.txt")
               if r["taxonRank"] == "ESPECIE" and r["taxonomicStatus"] == "NOME_ACEITO"}
    saida = {simples(s): aceitos[i] for i, nomes in load_synonyms(flora).items() if i in aceitos for s in nomes}
    return saida | {simples(n): n for n in aceitos.values()}


_C: dict[str, str] = {}
_N: set[str] = set()


def _preparar(c, n):
    global _C, _N
    _C, _N = c, n


def _ler(caminho: str) -> set[tuple[str, str]]:
    return nomes_do_texto(Path(caminho).read_text(encoding="utf-8", errors="ignore"), _C, _N)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--textos", action="append", required=True)
    a = ap.parse_args()
    sinonimos, fichas = load_synonyms(RAIZ / "data" / "raw" / "flora"), {}
    for p in sorted((RAIZ / "curadoria" / "fichas").glob("*.json")):
        d = json.loads(p.read_text(encoding="utf-8"))
        site = RAIZ / "site" / "dados" / "plantas" / p.name
        nomes = json.loads(site.read_text(encoding="utf-8"))["nomes"] if site.exists() else [
            n["nome"] for n in d.get("nomes_populares") or []]
        fichas[d["nome"]] = {"slug": p.stem, "principal": d["nome_popular_principal"],
                             "nomes": list(dict.fromkeys([d["nome_popular_principal"], *nomes])),
                             "sinonimos": sinonimos.get(d["especie_id"], [])}
    nomes = {k for f in fichas.values() for n in f["nomes"] if (k := simples(n)) and len(k.split()) <= MAIOR}
    arquivos = {p.stem: str(p) for t in a.textos for p in sorted(Path(t).glob("*.txt"))}
    usos: dict[str, Counter] = defaultdict(Counter)
    with ProcessPoolExecutor(6, initializer=_preparar,
                             initargs=(carregar_cientificos(RAIZ / "data" / "raw" / "flora"), nomes)) as ex:
        for achados in ex.map(_ler, arquivos.values(), chunksize=20):
            for nome, especie in achados:
                usos[nome][especie] += 1
    s = suspeitas(fichas, usos)
    for e, r in s.items():
        r["slug"] = fichas[e]["slug"]
        r["nomes"] = {n: v for n in fichas[e]["nomes"] if (v := usos.get(simples(n), {}).get(e, 0))}
    SAIDA.write_text(json.dumps({"feito_em": datetime.date.today().isoformat(), "documentos": len(arquivos),
                                 "olhar": dict(sorted(s.items(), key=lambda x: x[1]["slug"]))},
                                ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(len(arquivos), "documentos;", len(fichas), "fichas;", len(s), "nomes para olhar")


if __name__ == "__main__":
    main()
