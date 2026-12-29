"""Nomes populares que várias espécies dividem (curadoria/nomes-divididos.json) → site/dados/nomes.json, uma página cada.

Só conta a espécie em que outra fonte além do iNaturalist dá o nome."""
from __future__ import annotations

import json
import re
import sqlite3
from contextlib import closing
from pathlib import Path

from nativas.catalogo import normalizar

FLORA = {"titulo": "Flora e Funga do Brasil", "url": "https://floradobrasil.jbrj.gov.br/"}
MINIMO = 3


def _chave(nome: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", normalizar(nome)).strip()


def _fontes(nome: str, e: dict, coletados: dict, ficha: dict | None, fontes: list[dict]) -> list[dict]:
    """Quem dá esse nome à espécie, sem o iNaturalist. Na ficha, nome sem citação própria é da Flora."""
    k = _chave(nome)
    if ficha:
        if k not in map(_chave, [*ficha["nomes"], ficha["popular"]]):
            return []
        cit = [c for x in ficha.get("nomes_citacoes") or [] if _chave(x["nome"]) == k for c in x["citacoes"]]
        return [{"titulo": fontes[c["fonte"]]["titulo"], "url": fontes[c["fonte"]]["url"], "local": c["local"]}
                for c in cit] or [FLORA]
    if k not in map(_chave, e["populares"]):
        return []
    codigos = [c for n, c in coletados["especies"].get(str(e["id"]), {}).items() if _chave(n) == k]
    if not codigos:
        return [FLORA]
    return [coletados["fontes"][c] for c in codigos if not c.startswith("inat")]


def montar_nome(nome: str, catalogo: list[dict], coletados: dict, fichas: dict[int, dict], fontes: list[dict],
                minimo: int = MINIMO) -> dict:
    especies = []
    for e in catalogo:
        ficha = fichas.get(e["id"])
        quem = _fontes(nome, e, coletados, ficha, fontes)
        if not quem:
            continue
        # o título da linha: outro nome da espécie, também com fonte; sem ele, só o científico
        popular = ficha["popular"] if ficha else next(
            (n for n in e["populares"] if _chave(n) != _chave(nome) and _fontes(n, e, coletados, None, fontes)), None)
        if popular and _chave(popular) == _chave(e["cientifico"]):
            popular = None
        principal = ficha["popular"] if ficha else next(iter(e["populares"]), "")
        especies.append({
            **{c: e[c] for c in ("id", "slug", "cientifico", "familia", "biomas", "estados", "curada", "formas")},
            "popular": popular, "principal": _chave(principal) == _chave(nome),
            "foto": ficha["foto"] if ficha else e["foto"],
            "porte_m": ficha["porte_m"] if ficha else None, "fontes": quem})
    if len(especies) < minimo:
        raise ValueError(f"nome dividido por menos de {minimo} espécies: {nome} ({len(especies)})")
    especies.sort(key=lambda x: (not x["curada"], not x["principal"], not x["foto"], -len(x["estados"]), x["cientifico"]))
    return {"slug": _chave(nome).replace(" ", "-"), "nome": nome, "especies": especies}


def enderecos_retirados(retirados: dict[str, str], divididos: list[str], fichas: list[dict]) -> dict[str, dict]:
    """Página de nome que já esteve no ar e perdeu o motivo (o nome é de uma planta só): o endereço leva à ficha."""
    por_slug, saida = {f["slug"]: f for f in fichas}, {}
    for nome, slug in retirados.items():
        if slug not in por_slug or _chave(nome) in map(_chave, divididos):
            raise ValueError(f"nomes-retirados: {nome}: sem ficha no ar, ou ainda em nomes-divididos")
        saida[_chave(nome).replace(" ", "-")] = {"slug": slug, "nome": nome, "popular": por_slug[slug]["popular"]}
    return saida


def exportar_nomes(curadoria: Path, db: Path, coletados: dict, saida: Path) -> int:
    """Precisa do catálogo, das fichas e de fontes.json já exportados em `saida`."""
    ler = lambda p: json.loads(Path(p).read_text(encoding="utf-8"))  # noqa: E731
    with closing(sqlite3.connect(str(db))) as con:
        formas = {i: json.loads(f) for i, f in con.execute("SELECT id, formas_vida FROM especie")}
    catalogo = [{**e, "formas": formas[e["id"]]} for b in sorted((saida / "catalogo").glob("[0-9]*.json")) for e in ler(b)]
    fichas = {int(f["id"]): f for f in map(ler, (saida / "plantas").glob("*.json"))}
    por_chave: dict[str, list[dict]] = {}
    for e in catalogo:
        f = fichas.get(e["id"])
        for k in {_chave(n) for n in ([*f["nomes"], f["popular"]] if f else e["populares"])}:
            por_chave.setdefault(k, []).append(e)
    fontes = ler(saida / "fontes.json")
    divididos = ler(Path(curadoria) / "nomes-divididos.json")
    nomes = [montar_nome(n, por_chave.get(_chave(n), []), coletados, fichas, fontes) for n in divididos]
    nomes.sort(key=lambda n: n["slug"])
    if len({n["slug"] for n in nomes}) != len(nomes):
        raise ValueError("nomes-divididos: nome repetido")
    retirados = enderecos_retirados(ler(Path(curadoria) / "nomes-retirados.json"), divididos, list(fichas.values()))
    (saida / "enderecos-nomes.json").write_text(json.dumps(retirados, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    (saida / "nomes.json").write_text(json.dumps(nomes, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return len(nomes)
