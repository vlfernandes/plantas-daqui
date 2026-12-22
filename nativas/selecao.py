"""Junta as candidatas propostas por bioma e escolhe a lista final de espécies a curar."""
from __future__ import annotations

from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable, Iterable

import yaml


@dataclass(frozen=True)
class Candidata:
    id: int
    nome: str
    nome_popular: str
    tipo: str
    bioma: str
    rank: int  # posição na lista do bioma (0 = mais prioritária)
    dados: dict = field(default_factory=dict, compare=False, hash=False)


def carregar_candidatas(pasta: Path) -> list[Candidata]:
    """Lê `<bioma>.yaml` (ignora `final.yaml`). Num arquivo de tema (`bioma: tema`), vale o bioma de cada candidata."""
    saida: list[Candidata] = []
    for arq in sorted(Path(pasta).glob("*.yaml")):
        if arq.name == "final.yaml":
            continue
        d = yaml.safe_load(arq.read_text(encoding="utf-8")) or {}
        for rank, c in enumerate(d.get("candidatas", [])):
            saida.append(Candidata(id=int(c["id"]), nome=c["nome"], nome_popular=c.get("nome_popular", ""),
                                   tipo=c.get("tipo", ""), bioma=c.get("bioma") or d["bioma"], rank=rank,
                                   dados=c))
    return saida


def conferir(candidatas: Iterable[Candidata], consulta: Callable[[int], tuple[str, tuple[str, ...]] | None]):
    """`consulta(id)` → (nome, biomas) do catálogo ou None. Devolve (aceitas, [(rejeitada, motivo)])."""
    ok: list[Candidata] = []
    rejeitadas: list[tuple[Candidata, str]] = []
    for c in candidatas:
        achado = consulta(c.id)
        if achado is None:
            rejeitadas.append((c, "id não existe no catálogo"))
        elif achado[0] != c.nome:
            rejeitadas.append((c, f"nome {c.nome!r} difere do catálogo: {achado[0]!r}"))
        elif c.bioma not in achado[1]:
            rejeitadas.append((c, f"bioma {c.bioma} não consta no catálogo"))
        else:
            ok.append(c)
    return ok, rejeitadas


def escolher(
    candidatas: list[Candidata],
    biomas_da_especie: dict[int, tuple[str, ...]],
    metas: dict[str, int],
    total: int,
    excluir: set[int] = frozenset(),
    ja_feitas: Iterable[tuple[str, ...]] = (),
) -> list[int]:
    """Rodízio entre biomas abaixo da meta (pela ordem de prioridade de cada um); depois completa por rank.

    Uma espécie conta para todos os biomas em que é nativa; `ja_feitas` são os biomas de fichas existentes.
    """
    contagem = Counter(b for bs in ja_feitas for b in bs)
    filas = {b: sorted((c for c in candidatas if c.bioma == b), key=lambda c: c.rank) for b in metas}
    escolha: list[int] = []

    def pode(i: int) -> bool:
        return i not in excluir and i not in escolha

    def pegar(i: int) -> None:
        escolha.append(i)
        contagem.update(biomas_da_especie.get(i, ()))

    avancou = True
    while avancou and len(escolha) < total:
        avancou = False
        for b, fila in filas.items():
            if len(escolha) >= total or contagem[b] >= metas[b]:
                continue
            while fila and not pode(fila[0].id):
                fila.pop(0)
            if fila:
                pegar(fila.pop(0).id)
                avancou = True

    ordem = list(metas)
    resto = sorted(candidatas, key=lambda c: (c.rank, ordem.index(c.bioma) if c.bioma in ordem else len(ordem)))
    for c in resto:
        if len(escolha) >= total:
            break
        if pode(c.id):
            pegar(c.id)
    return escolha
