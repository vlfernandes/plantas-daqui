"""Baixa Flora e Funga do Brasil + IBGE e constrói data/catalogo.sqlite.

Uso: python scripts/construir_catalogo.py [--forcar]
"""
from __future__ import annotations

import argparse
import datetime as dt
import sys
import zipfile
from pathlib import Path

import httpx

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from nativas.catalogo import construir_catalogo, impressao_curadoria  # noqa: E402
from nativas.ficha import (ids_curados, nomes_populares_das_fichas, outros_nomes_das_fichas,  # noqa: E402
                           variedades_das_fichas)
from nativas.flora import (load_foreign_vernaculars, load_native_species, load_synonym_vernaculars,  # noqa: E402
                           load_synonyms)
from nativas.biomas import aplicar_biomas_extra, carregar_biomas_extra  # noqa: E402
from nativas.fora import carregar_fora, tirar_de_fora  # noqa: E402
from nativas.ibge import load_municipios  # noqa: E402
from nativas.nomes import aplicar_coletados, arrumar_nomes, carregar_coletados, carregar_errados, carregar_ofensivos  # noqa: E402

RAW = RAIZ / "data" / "raw"
IBGE = "https://geoftp.ibge.gov.br/informacoes_ambientais/estudos_ambientais/biomas/documentos/"
FONTES = {
    "flora.zip": "https://ipt.jbrj.gov.br/jbrj/archive.do?r=lista_especies_flora_brasil",
    "Lista_Municipio_Bioma_250mil.xls": IBGE + "Lista_Municipio_Bioma_250mil.xls",
    "Bioma_Predominante_por_Municipio_2024.csv": IBGE + "Bioma_Predominante_por_Municipio_2024.csv",
}


def baixar(nome: str, url: str, forcar: bool) -> Path:
    destino = RAW / nome
    if destino.exists() and not forcar:
        print(f"já existe: {destino.name}")
        return destino
    print(f"baixando {url}")
    with httpx.stream("GET", url, timeout=120, follow_redirects=True) as r:
        r.raise_for_status()
        with destino.open("wb") as f:
            for parte in r.iter_bytes():
                f.write(parte)
    return destino


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--forcar", action="store_true", help="baixar de novo mesmo se já existir")
    args = ap.parse_args()

    RAW.mkdir(parents=True, exist_ok=True)
    arquivos = {nome: baixar(nome, url, args.forcar) for nome, url in FONTES.items()}

    flora_dir = RAW / "flora"
    with zipfile.ZipFile(arquivos["flora.zip"]) as z:
        z.extractall(flora_dir)

    nativas = tirar_de_fora(load_native_species(flora_dir),
                            carregar_fora(RAIZ / "curadoria" / "fora-do-catalogo.json"))
    especies, so_busca = aplicar_coletados(nativas,
                                           carregar_coletados(RAIZ / "curadoria" / "nomes-coletados.json"),
                                           ids_curados(RAIZ / "curadoria" / "fichas"))
    for i, nomes in outros_nomes_das_fichas(RAIZ / "curadoria" / "fichas").items():
        so_busca[i] = [*nomes, *so_busca.get(i, [])]
    padrao, das_fichas = carregar_ofensivos(RAIZ / "curadoria" / "nomes-ofensivos.json")
    especies, ofensivos = arrumar_nomes(especies, padrao, carregar_errados(RAIZ / "curadoria" / "nomes-errados.json"))
    especies = aplicar_biomas_extra(especies, carregar_biomas_extra(RAIZ / "curadoria" / "biomas-extra.json"))
    for extra in (ofensivos, das_fichas, load_foreign_vernaculars(flora_dir)):
        for i, nomes in extra.items():
            so_busca[i] = [*so_busca.get(i, []), *nomes]
    municipios = load_municipios(
        arquivos["Lista_Municipio_Bioma_250mil.xls"],
        arquivos["Bioma_Predominante_por_Municipio_2024.csv"],
    )
    meta = {
        "curadoria": impressao_curadoria(RAIZ / "curadoria"),
        "construido_em": dt.datetime.now().isoformat(timespec="seconds"),
        "flora_baixada_em": dt.datetime.fromtimestamp(arquivos["flora.zip"].stat().st_mtime).isoformat(timespec="seconds"),
        "flora_fonte": FONTES["flora.zip"],
        "flora_licenca": "CC-BY 4.0 — Flora e Funga do Brasil, Jardim Botânico do Rio de Janeiro",
    }
    db = RAIZ / "data" / "catalogo.sqlite"
    sinonimos = load_synonyms(flora_dir)
    nomes_extra = nomes_populares_das_fichas(RAIZ / "curadoria" / "fichas")
    variedades = variedades_das_fichas(RAIZ / "curadoria" / "fichas")
    construir_catalogo(especies, municipios.values(), db, meta, sinonimos=sinonimos, nomes_extra=nomes_extra,
                       variedades=variedades, populares_de_sinonimos=load_synonym_vernaculars(flora_dir),
                       nomes_so_busca=so_busca)
    print(f"espécies nativas: {len(especies)}")
    print(f"municípios: {len(municipios)}")
    print(f"sinônimos indexados: {sum(map(len, sinonimos.values()))} · nomes de fichas: {len(nomes_extra)}")
    print(f"banco: {db}")


if __name__ == "__main__":
    main()
