"""Leva os achados revisados de nomes e variedades para as fichas e as fontes novas para fontes.d.

Uso: python scripts/importar_nomes.py [--gravar]
Lê curadoria/pesquisa/nomes-variedades/lote-*-achados.json e revisao-*.json. Rodar de novo não duplica nada.
"""
from __future__ import annotations

import argparse
import json
import sys
from collections import Counter
from pathlib import Path

import yaml

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from nativas.catalogo import normalizar  # noqa: E402
from nativas.ficha import carregar_fontes  # noqa: E402

PASTA = RAIZ / "curadoria" / "pesquisa" / "nomes-variedades"
FICHAS = RAIZ / "curadoria" / "fichas"
RNC = {"id": "mapa-rnc-2026", "titulo": "Registro Nacional de Cultivares (lista de cultivares registradas, consultada em 23/12/2026)",
       "autor": "Ministério da Agricultura e Pecuária", "ano": 2026,
       "url": "https://sistemas.agricultura.gov.br/snpc/cultivarweb/cultivares_registradas.php",
       "licenca": "dados públicos (fatos citados)"}


def aplicar_revisao(itens: list[dict], remover: dict, corrigir: dict) -> list[dict]:
    """Os itens que ficam, com as correções; `obs` é só da pesquisa e não vai para a ficha."""
    return [{k: v for k, v in {**x, **corrigir.get(x["nome"], {})}.items() if k != "obs" and v is not None}
            for x in itens if x["nome"] not in remover]


def acrescentar(atuais: list[dict], novos: list[dict], ja: set[str]) -> list[dict]:
    """Junta o que ainda não está, comparando sem acento nem hífen. `ja` são nomes que o site já mostra."""
    vistos = ja | {normalizar(x["nome"]) for x in atuais}
    saida = list(atuais)
    for x in novos:
        if normalizar(x["nome"]) not in vistos:
            vistos.add(normalizar(x["nome"]))
            saida.append(x)
    return saida


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--gravar", action="store_true")
    gravar = ap.parse_args().gravar
    revisao: dict[str, dict] = {}
    for f in sorted(PASTA.glob("revisao-*.json")):
        revisao.update(json.loads(f.read_text(encoding="utf-8")))
    registro = carregar_fontes(RAIZ / "curadoria" / "fontes.yaml")
    por_url = {f.url: i for i, f in registro.items()}
    novas: dict[str, dict] = {} if RNC["id"] in registro else {RNC["id"]: RNC}
    achados: dict[str, dict] = {}
    troca_de: dict[str, dict[str, str]] = {}
    for f in sorted(PASTA.glob("lote-*-achados.json")):
        d = json.loads(f.read_text(encoding="utf-8"))
        trocar: dict[str, str] = {}
        for fonte in d["fontes_novas"]:
            i = fonte["id"]
            if i == RNC["id"]:
                continue
            if fonte["url"] in por_url:
                trocar[i] = por_url[fonte["url"]]
            elif i in registro or i in novas:
                raise SystemExit(f"id de fonte repetido com URL diferente: {i}")
            else:
                novas[i] = fonte
                por_url[fonte["url"]] = i
        for slug, e in d["especies"].items():
            achados[slug] = e
            troca_de[slug] = trocar
    total: Counter = Counter()
    citadas: set[str] = set()
    prontas: dict[Path, dict] = {}
    for slug, e in achados.items():
        caminho = FICHAS / f"{slug}.json"
        ficha = json.loads(caminho.read_text(encoding="utf-8"))
        r, trocar = revisao.get(slug, {}), troca_de[slug]
        for tipo in ("nomes", "variedades"):
            campo = "nomes_populares" if tipo == "nomes" else "variedades"
            itens = aplicar_revisao(e.get(tipo) or [], r.get(f"remover_{tipo}", {}), r.get(f"corrigir_{tipo}", {}))
            for x in itens:
                x["citacoes"] = [{**c, "fonte_id": trocar.get(c["fonte_id"], c["fonte_id"])} for c in x["citacoes"]]
            ja = {normalizar(ficha["nome_popular_principal"])} if tipo == "nomes" else set()
            antes = ficha.get(campo) or []
            depois = acrescentar(antes, itens, ja)
            total[tipo] += len(depois) - len(antes)
            if len(depois) > len(antes):
                ficha[campo] = depois
                total[f"fichas com {tipo}"] += 1
                prontas[caminho] = ficha
            citadas |= {c["fonte_id"] for x in depois for c in x["citacoes"]}
    faltam = citadas - registro.keys() - novas.keys()
    if faltam:
        raise SystemExit(f"citações sem fonte cadastrada: {sorted(faltam)}")
    usadas = [f for i, f in novas.items() if i in citadas]
    # só grava depois de tudo conferido
    if gravar:
        for caminho, ficha in prontas.items():
            caminho.write_text(json.dumps(ficha, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        if usadas:
            destino = RAIZ / "curadoria" / "fontes.d" / "nomes-variedades.yaml"
            if destino.exists():
                raise SystemExit(f"{destino} já existe: junte as fontes à mão")
            destino.write_text(yaml.safe_dump(usadas, allow_unicode=True, sort_keys=False, width=1000), encoding="utf-8")
    print(dict(total), f"fontes novas: {len(usadas)}")


if __name__ == "__main__":
    main()
