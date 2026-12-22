"""Fichas curadas e fontes → JSON do site (contrato em site/src/lib/tipos.ts)."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Callable

from nativas.ficha import (LARGURA_GRANDE_M, LARGURA_MEDIO_M, LARGURA_MIN_CALCADA_M, Ficha, Fonte,
                           carregar_fontes, e_curada, passa_calcada, passa_filtro)


def calcada_exportada(ficha: Ficha) -> tuple[bool, float | None]:
    """(passa com fio na menor largura, menor largura sem fio que passa). Usa `passa_calcada`."""
    fio_ok = passa_calcada(ficha, tem_fio=True, largura_m=LARGURA_MIN_CALCADA_M)
    largura_min = next((w for w in (LARGURA_MIN_CALCADA_M, LARGURA_MEDIO_M, LARGURA_GRANDE_M)
                        if passa_calcada(ficha, tem_fio=False, largura_m=w)), None)
    return fio_ok, largura_min


def valor_fauna(ficha: Ficha) -> int:
    """Abelhas +2, aves +2, borboletas +1, frutífera +1."""
    return (2 * passa_filtro(ficha, "abelhas") + 2 * passa_filtro(ficha, "aves")
            + (ficha.borboletas.tem_valor and len(ficha.borboletas.valor) > 0)
            + passa_filtro(ficha, "frutifera"))


def indice_fontes(fontes: dict[str, Fonte]) -> tuple[list[dict], dict[str, int]]:
    """Lista de fontes (ordenada por id) e o índice de cada id nela."""
    ordenadas = [fontes[i] for i in sorted(fontes)]
    lista = [{"id": f.id, "titulo": f.titulo, "autor": f.autor, "ano": f.ano, "url": f.url, "licenca": f.licenca}
             for f in ordenadas]
    return lista, {f.id: n for n, f in enumerate(ordenadas)}


def resumo_planta(ficha: Ficha, especie, slug: str, fontes_idx: dict[str, int]) -> dict:
    fio_ok, largura_min = calcada_exportada(ficha)
    fotos = [f.model_dump() for f in ficha.fotos]
    return {
        "id": ficha.especie_id, "slug": slug, "popular": ficha.nome_popular_principal,
        "cientifico": ficha.nome, "tipo": ficha.tipo, "foto": fotos[0] if fotos else None,
        "estados": list(especie.estados), "biomas": list(especie.biomas),
        "luz": list(ficha.luz.valor) if ficha.luz.tem_valor else None,
        "porte_m": ficha.porte_m.valor if ficha.porte_m.tem_valor else None,
        "vaso_ou_chao": ficha.vaso_ou_chao.valor if ficha.vaso_ou_chao.tem_valor else None,
        "frutifera": ficha.frutifera.valor if ficha.frutifera.tem_valor else None,
        "abelhas": passa_filtro(ficha, "abelhas"), "aves": passa_filtro(ficha, "aves"),
        "borboletas": bool(ficha.borboletas.tem_valor and len(ficha.borboletas.valor) > 0),
        "pets_sem_relatos": passa_filtro(ficha, "seguro_pets"),
        "calcada_fio_ok": fio_ok, "calcada_largura_min": largura_min,
        "fauna": valor_fauna(ficha),
    }


def _campo(campo, fontes_idx: dict[str, int], slug: str) -> dict:
    d = campo.model_dump(mode="json")
    cits = []
    for c in campo.citacoes:
        if c.fonte_id not in fontes_idx:
            raise ValueError(f"ficha {slug}: citação para fonte desconhecida: {c.fonte_id}")
        cits.append({"fonte": fontes_idx[c.fonte_id], "local": c.local})
    return {"valor": d["valor"], "confianca": d["confianca"], "citacoes": cits}


def planta_completa(ficha: Ficha, especie, slug: str, fontes_idx: dict[str, int]) -> dict:
    campos = {n: _campo(c, fontes_idx, slug) for n, c in ficha.campos().items() if n != "alertas"}
    return {
        **resumo_planta(ficha, especie, slug, fontes_idx),
        "nomes": list(especie.nomes_populares), "resumo": ficha.resumo,
        "fotos": [f.model_dump() for f in ficha.fotos],
        "campos": campos, "alertas": _campo(ficha.alertas, fontes_idx, slug),
    }


def _escrever(path: Path, dados) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(dados, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def exportar(fichas_dir: Path, fontes_path: Path, saida: Path, obter_especie: Callable[[int], object]) -> int:
    """Grava curadas.json, plantas/<slug>.json e fontes.json em `saida`. Devolve o nº de curadas."""
    registro = carregar_fontes(fontes_path)
    curadas: list[tuple[str, Ficha, object]] = []
    for arq in sorted(Path(fichas_dir).glob("*.json")):
        ficha = Ficha.model_validate_json(arq.read_text(encoding="utf-8"))
        if not e_curada(ficha):
            continue
        especie = obter_especie(ficha.especie_id)
        if especie is None:
            raise ValueError(f"ficha {arq.stem}: especie_id {ficha.especie_id} não existe no catálogo")
        for campo in ficha.campos().values():
            for c in campo.citacoes:
                if c.fonte_id not in registro:
                    raise ValueError(f"ficha {arq.stem}: citação para fonte desconhecida: {c.fonte_id}")
        curadas.append((arq.stem, ficha, especie))

    citadas = {c.fonte_id for _, f, _ in curadas for campo in f.campos().values() for c in campo.citacoes}
    lista, idx = indice_fontes({i: registro[i] for i in citadas})

    saida = Path(saida)
    if (saida / "plantas").exists():
        for velho in (saida / "plantas").glob("*.json"):
            velho.unlink()
    resumos = []
    for slug, ficha, especie in curadas:
        resumos.append(resumo_planta(ficha, especie, slug, idx))
        _escrever(saida / "plantas" / f"{slug}.json", planta_completa(ficha, especie, slug, idx))
    resumos.sort(key=lambda r: (-r["fauna"], r["popular"].casefold(), r["slug"]))
    _escrever(saida / "curadas.json", resumos)
    _escrever(saida / "fontes.json", lista)
    return len(resumos)
