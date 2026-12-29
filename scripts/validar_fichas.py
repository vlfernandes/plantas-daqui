"""Valida todas as fichas curadas.

Uso: python scripts/validar_fichas.py [--fichas curadoria/fichas] [--fontes curadoria/fontes.yaml] [--lacunas] [--fonte-fraca]
Sai com código 1 se alguma ficha for inválida.
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from pydantic import ValidationError  # noqa: E402

from nativas.ficha import Ficha, avisos_ficha, carregar_fontes, campos_de_fonte_fraca, e_curada, validar_contra_catalogo, validar_ficha  # noqa: E402


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--fichas", type=Path, default=RAIZ / "curadoria" / "fichas")
    ap.add_argument("--fontes", type=Path, default=RAIZ / "curadoria" / "fontes.yaml")
    ap.add_argument("--catalogo", type=Path, default=RAIZ / "data" / "catalogo.sqlite",
                    help="confere id e nome com o catálogo (pulado se o arquivo não existir)")
    ap.add_argument("--lacunas", action="store_true", help="lista os campos vazios que ainda ninguém procurou")
    ap.add_argument("--fonte-fraca", action="store_true", help="lista os dados que só têm compilação, clube ou imprensa")
    args = ap.parse_args()
    get_especie = None
    if args.catalogo.exists():
        from nativas.catalogo import get_especie

    fontes = carregar_fontes(args.fontes)
    arquivos = sorted(args.fichas.glob("*.json"))
    invalidas = curadas = abertas = procuradas = so_fraca = 0
    for arq in arquivos:
        try:
            ficha = Ficha.model_validate_json(arq.read_text(encoding="utf-8"))
        except ValidationError as e:
            invalidas += 1
            print(f"{arq.name}: ERRO de formato")
            for err in e.errors():
                print(f"    {'.'.join(map(str, err['loc']))}: {err['msg']}")
            continue
        erros = validar_ficha(ficha, fontes)
        if get_especie is not None:
            erros += validar_contra_catalogo(ficha, get_especie(args.catalogo, ficha.especie_id))
        if erros:
            invalidas += 1
            print(f"{arq.name}: ERRO")
            for err in erros:
                print(f"    {err}")
            continue
        curada = e_curada(ficha)
        curadas += curada
        sem_dados = ficha.contar_sem_dados()
        print(f"{arq.name}: ok · {'curada' if curada else 'NÃO curada'} · {sem_dados} sem_dados")
        lacunas = ficha.lacunas_abertas()
        abertas += len(lacunas)
        procuradas += sum(c.procurado_em is not None for c in ficha.campos().values())
        if args.lacunas and lacunas:
            print(f"    a procurar: {', '.join(lacunas)}")
        fracos = campos_de_fonte_fraca(ficha, fontes)
        so_fraca += len(fracos)
        if args.fonte_fraca and fracos:
            print(f"    só fonte fraca: {', '.join(fracos)}")
        for aviso in avisos_ficha(ficha, fontes):
            print(f"    aviso: {aviso}")
    print(f"\n{len(arquivos)} fichas · {invalidas} inválidas · {curadas} curadas")
    print(f"lacunas: {abertas} a procurar · {procuradas} já procuradas, sem fonte")
    print(f"só com fonte fraca: {so_fraca} dados")
    return 1 if invalidas else 0


if __name__ == "__main__":
    sys.exit(main())
