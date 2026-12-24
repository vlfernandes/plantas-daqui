"""Confere curadoria/trocas/trocas.json. Uso: PYTHONPATH=. python curadoria/trocas/validar.py"""
import json
import re
import sys
from pathlib import Path

from nativas.exportar import PAPEIS_TROCA, trocas_exportadas
from nativas.ficha import carregar_fontes

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parents[1]
CAMPOS = {"id", "nome", "outros_nomes", "cientifico", "origem", "papel", "origem_citacoes", "papel_citacoes",
          "por_que", "nativas", "sem_ficha"}
SEGURA = re.compile(r"\bsegur[ao]s?\b", re.I)


def validar() -> tuple[list[str], list[dict]]:
    trocas = json.loads((AQUI / "trocas.json").read_text(encoding="utf-8"))
    curadas = json.loads((RAIZ / "site/dados/curadas.json").read_text(encoding="utf-8"))
    slugs = {c["slug"] for c in curadas}
    cientificos = {c["cientifico"] for c in curadas}
    registro = {**carregar_fontes(RAIZ / "curadoria/fontes.yaml"), **carregar_fontes(AQUI / "fontes.yaml")}
    erros: list[str] = []
    ids: set[str] = set()
    usadas: set[str] = set()

    def citacoes(onde: str, cits) -> None:
        if not cits:
            erros.append(f"{onde}: sem citação")
        for c in cits or []:
            usadas.add(c.get("fonte_id"))
            if c.get("fonte_id") not in registro:
                erros.append(f"{onde}: fonte desconhecida {c.get('fonte_id')}")
            if not (c.get("local") or "").strip():
                erros.append(f"{onde}: citação sem local")

    def texto(onde: str, t) -> None:
        if not (t or "").strip():
            erros.append(f"{onde}: texto vazio")
        elif SEGURA.search(t):
            erros.append(f"{onde}: não use 'segura': {t}")

    for t in trocas:
        i = t.get("id", "?")
        if set(t) != CAMPOS:
            erros.append(f"{i}: campos a mais ou a menos: {sorted(set(t) ^ CAMPOS)}")
            continue
        if i in ids:
            erros.append(f"{i}: id repetido")
        ids.add(i)
        texto(f"{i} nome", t["nome"])
        texto(f"{i} origem", t["origem"])
        if t["origem"].endswith("."):
            erros.append(f"{i}: origem com ponto final")
        if t["cientifico"] in cientificos:
            erros.append(f"{i}: {t['cientifico']} tem ficha de nativa publicada")
        papeis = [t["papel"]] if isinstance(t["papel"], str) else t["papel"]
        if not papeis or not set(papeis) <= PAPEIS_TROCA:
            erros.append(f"{i}: papel inválido {papeis}")
        citacoes(f"{i} origem", t["origem_citacoes"])
        citacoes(f"{i} papel", t["papel_citacoes"])
        if t["por_que"] is not None:
            texto(f"{i} por_que", t["por_que"]["texto"])
            citacoes(f"{i} por_que", t["por_que"]["citacoes"])
        if not 2 <= len(t["nativas"]) <= 5:
            erros.append(f"{i}: {len(t['nativas'])} nativas (de 2 a 5)")
        vistos: set[str] = set()
        for n in t["nativas"]:
            onde = f"{i} > {n['slug']}"
            if n["slug"] not in slugs:
                erros.append(f"{onde}: sem ficha publicada")
            if n["slug"] in vistos:
                erros.append(f"{onde}: nativa repetida")
            vistos.add(n["slug"])
            if n["tipo"] not in ("fonte", "papel"):
                erros.append(f"{onde}: tipo inválido {n['tipo']}")
            texto(onde, n["texto"])
            citacoes(onde, n["citacoes"])
        for s in t["sem_ficha"]:
            citacoes(f"{i} sem_ficha {s['cientifico']}", s["citacoes"])
            if s["cientifico"] in cientificos:
                erros.append(f"{i}: sem_ficha {s['cientifico']} já tem ficha")
    sobrando = set(carregar_fontes(AQUI / "fontes.yaml")) - usadas
    if sobrando:
        erros.append(f"fontes sem uso em trocas/fontes.yaml: {', '.join(sorted(sobrando))}")
    if not erros:
        trocas_exportadas(trocas, registro, slugs)  # o exportador tem de aceitar
    return erros, trocas


if __name__ == "__main__":
    erros, trocas = validar()
    for e in erros:
        print("ERRO", e)
    tipos = [n["tipo"] for t in trocas for n in t["nativas"]]
    print(f"{len(trocas)} exóticas, {tipos.count('fonte')} trocas 'fonte', {tipos.count('papel')} trocas 'papel', {len(erros)} erros")
    sys.exit(bool(erros))
