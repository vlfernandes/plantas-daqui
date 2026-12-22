"""Junta curadoria/selecao/<bioma>.yaml, confere no catálogo e grava curadoria/selecao/final.yaml.

Uso: python scripts/montar_selecao.py [--total 190]
"""
from __future__ import annotations

import argparse
import sys
from collections import Counter
from pathlib import Path

import yaml

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from nativas.catalogo import get_especie  # noqa: E402
from nativas.ficha import Ficha  # noqa: E402
from nativas.selecao import carregar_candidatas, conferir, escolher  # noqa: E402

# Meta de espécies curadas por bioma (plano da etapa 2, Global Constraints). Com --pasta curadoria/selecao3
# (rodada 3) valem as METAS_R3: o total do site depois da rodada, puxando os biomas com menos plantas.
METAS = {"Mata Atlântica": 50, "Cerrado": 45, "Amazônia": 30, "Caatinga": 30, "Pampa": 20, "Pantanal": 20}
METAS_R3 = {"Mata Atlântica": 175, "Cerrado": 165, "Amazônia": 125, "Caatinga": 120, "Pampa": 100, "Pantanal": 90}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--total", type=int, default=190)
    ap.add_argument("--catalogo", type=Path, default=RAIZ / "data" / "catalogo.sqlite")
    ap.add_argument("--pasta", type=Path, default=RAIZ / "curadoria" / "selecao")
    ap.add_argument("--rodada3", action="store_true", help="usa METAS_R3")
    args = ap.parse_args()
    pasta = args.pasta
    metas = METAS_R3 if args.rodada3 else METAS

    cache: dict[int, object] = {}

    def especie(i: int):
        if i not in cache:
            cache[i] = get_especie(args.catalogo, i)
        return cache[i]

    def consulta(i: int):
        e = especie(i)
        return None if e is None else (e.nome, e.biomas)

    ok, rejeitadas = conferir(carregar_candidatas(pasta), consulta)
    feitas = [Ficha.model_validate_json(p.read_text(encoding="utf-8")) for p in sorted((RAIZ / "curadoria" / "fichas").glob("*.json"))]
    ids_feitos = {f.especie_id for f in feitas}
    biomas = {c.id: especie(c.id).biomas for c in ok}
    escolha = escolher(ok, biomas, metas, args.total, excluir=ids_feitos,
                       ja_feitas=[especie(f.especie_id).biomas for f in feitas])

    por_id: dict[int, list] = {}
    for c in ok:
        por_id.setdefault(c.id, []).append(c)
    saida = []
    for i in escolha:
        cs = sorted(por_id[i], key=lambda c: c.rank)
        e = especie(i)
        fontes, motivos, alertas = [], [], []
        for c in cs:
            for f in c.dados.get("fontes", []) or []:
                if f not in fontes:
                    fontes.append(f)
            motivos += [m for m in c.dados.get("motivos", []) or [] if m not in motivos]
            if c.dados.get("alerta") and c.dados["alerta"] not in alertas:
                alertas.append(c.dados["alerta"])
        saida.append({
            "id": i, "nome": e.nome, "nome_popular": cs[0].nome_popular, "tipo": cs[0].tipo,
            "biomas": list(e.biomas), "proposta_por": [c.bioma for c in cs],
            "motivos": motivos, "alertas": alertas, "fontes": fontes,
        })
    (pasta / "final.yaml").write_text(yaml.safe_dump({"especies": saida}, allow_unicode=True, sort_keys=False), encoding="utf-8")

    cobertura = Counter(b for e in saida for b in e["biomas"]) + Counter(b for f in feitas for b in especie(f.especie_id).biomas)
    print(f"candidatas aceitas: {len(ok)} · rejeitadas: {len(rejeitadas)} · escolhidas: {len(saida)} (+{len(feitas)} do piloto)")
    for b, meta in metas.items():
        print(f"  {b}: {cobertura[b]} (meta {meta}){'' if cobertura[b] >= meta else '  ← abaixo da meta'}")
    print("tipos:", dict(Counter(e["tipo"] for e in saida)))
    for c, motivo in rejeitadas:
        print(f"  rejeitada [{c.bioma}] {c.id} {c.nome}: {motivo}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
