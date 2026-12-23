"""Candidatas para a galeria (até 10 fotos) das fichas (nativas.fotos.candidatas_galeria).

Grava data/raw/fotos_galeria.json (fora do git): por slug, as fotos atuais e as candidatas novas. Retomável:
pula os slugs já consultados. A escolha é feita a olho, em folhas de contato, e aplicada com
scripts/aplicar_galeria.py. Primeiro as fichas publicadas (curadas), depois as outras.
Uso: python scripts/candidatas_galeria.py [slug ...]   (sem slugs: todas as que faltam)
Faz ~2.500 consultas ao iNaturalist, uma por vez: não rode junto com outro script de fotos.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

import httpx  # noqa: E402

from nativas.ficha import Ficha, e_curada  # noqa: E402
from nativas.flora import load_synonyms  # noqa: E402
from nativas.fotos import _http_get, candidatas_galeria, criar_get_limitado  # noqa: E402

SAIDA = RAIZ / "data/raw/fotos_galeria.json"
ESPERAS = (30, 120, 300, 600)  # recuo em 429, 5xx e erro de rede


def get_com_recuo(url: str) -> dict:
    for espera in ESPERAS:
        try:
            return _http_get(url)
        except httpx.HTTPError as e:
            status = getattr(getattr(e, "response", None), "status_code", None)
            if status is not None and status != 429 and status < 500:
                raise
            print(f"  erro ({status or type(e).__name__}); nova tentativa em {espera}s", flush=True)
            time.sleep(espera)
    return _http_get(url)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("slugs", nargs="*", help="só estas fichas")
    args = ap.parse_args()
    get = criar_get_limitado(get_com_recuo, intervalo=1.2)
    feito = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    sinonimos = load_synonyms(RAIZ / "data/raw/flora")
    fichas = {p.stem: Ficha.model_validate_json(p.read_text(encoding="utf-8"))
              for p in sorted((RAIZ / "curadoria/fichas").glob("*.json"))}
    fila = [s for s in sorted(fichas, key=lambda s: (not e_curada(fichas[s]), s))
            if s not in feito and (not args.slugs or s in args.slugs)]
    for n, slug in enumerate(fila, 1):
        ficha = fichas[slug]
        atuais = {f.origem for f in ficha.fotos}
        cands = candidatas_galeria(ficha.nome, get, sinonimos=sinonimos.get(ficha.especie_id, []))
        feito[slug] = {
            "nome": ficha.nome, "popular": ficha.nome_popular_principal, "tipo": ficha.tipo,
            "curada": e_curada(ficha), "atuais": [f.model_dump() for f in ficha.fotos],
            "candidatas": [{**c, "foto": c["foto"].model_dump()} for c in cands if c["foto"].origem not in atuais],
        }
        tmp = SAIDA.with_suffix(".tmp")
        tmp.write_text(json.dumps(feito, ensure_ascii=False, indent=1), encoding="utf-8")
        os.replace(tmp, SAIDA)
        print(f"{n}/{len(fila)} {slug}: {len(feito[slug]['candidatas'])}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
