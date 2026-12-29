"""Exporta para o site: curadas.json, plantas/, fontes.json, fontes-regras.json, catalogo/, municipios.json, busca/.

Uso: python scripts/exportar_site.py [--saida site/dados]
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from functools import partial
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from nativas.catalogo import conferir_catalogo, get_especie  # noqa: E402
from nativas.exportar import (carregar_ameacadas, exportar, exportar_catalogo,  # noqa: E402
                              exportar_fontes_regras, exportar_trocas, registrar_enderecos)
from nativas.geo import (PROJECAO, carregar_centroides, montar_malha_estados,  # noqa: E402
                         montar_malha_uf, montar_mapa)
from nativas.ibge import UF_POR_CODIGO  # noqa: E402
from nativas.biomas import carregar_biomas_extra, fontes_de_bioma  # noqa: E402
from nativas.mudas import carregar_mudas  # noqa: E402
from nativas.nomes import carregar_coletados, carregar_ofensivos  # noqa: E402
from nativas.nomes_divididos import exportar_nomes  # noqa: E402


URL_BIOMAS = "https://geoftp.ibge.gov.br/informacoes_ambientais/estudos_ambientais/biomas/vetores/Biomas_250mil.zip"
NODE_BIN = "/opt/homebrew/opt/node@24/bin"
URL_MALHA_UF = ("https://servicodados.ibge.gov.br/api/v3/malhas/estados/{uf}"
                "?intrarregiao=municipio&qualidade=intermediaria&formato=application/vnd.geo%2Bjson")
URL_MALHA_ESTADOS = ("https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR"
                     "?intrarregiao=UF&qualidade=intermediaria&formato=application/vnd.geo%2Bjson")
PCT_MALHA_ESTADOS = "5%"  # divisas desenhadas no início; 2% abria serrilhado visível
PCT_MALHA_UF = "8%"


def gerar_mapa(raw: Path, saida: Path) -> int:
    """Malha de biomas do IBGE -> mapshaper (simplifica mantendo topologia, dissolve o contorno) -> mapa.json."""
    import urllib.request
    import zipfile

    pasta = raw / "biomas_250mil"
    shp = pasta / "lm_bioma_250.shp"
    if not shp.exists():
        pasta.mkdir(parents=True, exist_ok=True)
        zip_path = raw / "Biomas_250mil.zip"
        if not zip_path.exists():
            urllib.request.urlretrieve(URL_BIOMAS, zip_path)
        zipfile.ZipFile(zip_path).extractall(pasta)
    simp = raw / "biomas_simplificado"
    simp.mkdir(exist_ok=True)
    mapshaper = RAIZ / "site" / "node_modules" / ".bin" / "mapshaper"
    env = {**os.environ, "PATH": f"{NODE_BIN}:{os.environ['PATH']}"}
    # Comando registrado: simplifica a 0,2% dos vértices (Visvalingam, keep-shapes, topologia compartilhada),
    # grava os biomas, dissolve tudo no contorno do Brasil e grava. Coordenadas com 4 casas (~11 m).
    cmd = [str(mapshaper), str(shp), "encoding=utf8",
           "-simplify", "0.2%", "keep-shapes",
           "-o", str(simp / "biomas.geojson"), "format=geojson", "precision=0.0001", "force",
           "-dissolve",
           "-o", str(simp / "contorno.geojson"), "format=geojson", "precision=0.0001", "force"]
    subprocess.run(cmd, check=True, env=env)
    mapa = montar_mapa(json.loads((simp / "biomas.geojson").read_text(encoding="utf-8")),
                       json.loads((simp / "contorno.geojson").read_text(encoding="utf-8")))
    (saida / "mapa.json").write_text(json.dumps(mapa, ensure_ascii=False, separators=(",", ":")) + "\n",
                                     encoding="utf-8")
    (saida / "projecao.json").write_text(json.dumps(PROJECAO, indent=1) + "\n", encoding="utf-8")
    return len((saida / "mapa.json").read_bytes())


def _baixar(url: str, destino: Path) -> None:
    import urllib.request

    urllib.request.urlretrieve(url, destino)


def gerar_malhas(raw: Path, saida: Path, baixar=_baixar) -> dict[str, int]:
    """Malhas do IBGE (API v3, qualidade intermediária) -> mapshaper por UF -> malhas/estados.json e malhas/<UF>.json.

    Baixa o que faltar em `raw/malhas` e registra a data em `baixado_em.json`. Devolve {arquivo: bytes}.
    """
    import datetime

    pasta = raw / "malhas"
    pasta.mkdir(parents=True, exist_ok=True)
    alvos = {"estados-intermediaria": URL_MALHA_ESTADOS, **{uf: URL_MALHA_UF.format(uf=uf) for uf in UF_POR_CODIGO.values()}}
    meta_path = pasta / "baixado_em.json"
    meta = json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {}
    for nome, url in alvos.items():
        arq = pasta / f"{nome}.geojson"
        if not arq.exists():
            baixar(url, arq)
            meta[nome] = {"baixado_em": datetime.date.today().isoformat(), "url": url}
    meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    simp = pasta / "simplificado"
    simp.mkdir(exist_ok=True)
    mapshaper = RAIZ / "site" / "node_modules" / ".bin" / "mapshaper"
    env = {**os.environ, "PATH": f"{NODE_BIN}:{os.environ['PATH']}"}
    destino = saida / "malhas"
    destino.mkdir(parents=True, exist_ok=True)

    def simplificar(nome: str, pct: str) -> dict:
        # Comando registrado: Visvalingam, keep-shapes, topologia compartilhada (uma passada por arquivo,
        # então os municípios de uma UF dividem os mesmos arcos e não abrem frestas). Coordenadas com 4 casas.
        cmd = [str(mapshaper), str(pasta / f"{nome}.geojson"), "-simplify", pct, "keep-shapes",
               "-o", str(simp / f"{nome}.geojson"), "format=geojson", "precision=0.0001", "force"]
        subprocess.run(cmd, check=True, env=env, capture_output=True)
        return json.loads((simp / f"{nome}.geojson").read_text(encoding="utf-8"))

    def divisas(nome: str) -> dict:
        # Linhas entre dois polígonos da malha já simplificada (mesmos vértices, sem simplificar de novo).
        saida_linhas = simp / f"{nome}-divisas.geojson"
        cmd = [str(mapshaper), str(simp / f"{nome}.geojson"), "-innerlines",
               "-o", str(saida_linhas), "format=geojson", "precision=0.0001", "force"]
        subprocess.run(cmd, check=True, env=env, capture_output=True)
        return json.loads(saida_linhas.read_text(encoding="utf-8"))

    def gravar(nome: str, dados: dict) -> None:
        (destino / f"{nome}.json").write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")) + "\n",
                                              encoding="utf-8")

    estados = simplificar("estados-intermediaria", PCT_MALHA_ESTADOS)
    gravar("estados", montar_malha_estados(estados, divisas("estados-intermediaria")))
    for uf in UF_POR_CODIGO.values():
        gravar(uf, montar_malha_uf(uf, simplificar(uf, PCT_MALHA_UF)))
    return {p.name: len(p.read_bytes()) for p in sorted(destino.glob("*.json"))}


URL_IBGE_BIOMAS = "https://www.ibge.gov.br/geociencias/informacoes-ambientais/vegetacao/15842-biomas.html"
URL_IBGE_MALHAS = "https://servicodados.ibge.gov.br/api/docs/malhas?versao=3"
URL_FOTOS = "https://www.inaturalist.org/"
FONTES_ARQUIVOS = ["curadoria/fontes.yaml", "curadoria/fontes.d", "site/dados/fontes-regras.json"]


def gerar_versoes(raiz: Path, catalogo: Path, raw: Path, curadoria: Path, saida: Path) -> list[dict]:
    """site/dados/versoes.json: de quando é cada base. Lê o que está em data/ (fora do git) na hora da exportação."""
    from nativas.ficha import carregar_fontes
    from nativas.versoes import (data_biomas, data_fotos, data_malhas, data_primeira_aparicao,
                                 data_ultimo_commit, montar_versoes, sem_data, versao_flora, versao_kew)

    flora = versao_flora(catalogo, raw / "flora" / "eml.xml")
    fontes = carregar_fontes(curadoria / "fontes.yaml")

    def consultada(id_fonte: str, nome: str) -> dict:
        return {"id": id_fonte, "nome": nome, "tipo": "consultada", "url": fontes[id_fonte].url,
                "data": data_primeira_aparicao(raiz, id_fonte, FONTES_ARQUIVOS)}

    entradas = [
        {"id": "flora", "nome": "Flora e Funga do Brasil (lista de espécies)", "tipo": "baixada", **flora},
        {"id": "kew", "nome": "World Checklist of Vascular Plants, do Kew: plantas que só existem no Brasil",
         "tipo": "baixada", **versao_kew(curadoria / "pesquisa" / "endemismo.json")},
        {"id": "biomas", "nome": "Mapa de biomas do IBGE (1:250.000)", "tipo": "edicao",
         "data": data_biomas(raw / "biomas_250mil"), "url": URL_IBGE_BIOMAS},
        {"id": "malhas", "nome": "Malhas de estados e municípios do IBGE", "tipo": "baixada",
         "data": data_malhas(raw / "malhas"), "url": URL_IBGE_MALHAS},
        {"id": "fotos", "nome": "Fotos do iNaturalist", "tipo": "atualizada",
         "data": data_fotos(raw), "url": URL_FOTOS},
        {"id": "fichas", "nome": "Fichas de cultivo", "tipo": "revisada",
         "data": data_ultimo_commit(raiz, "curadoria/fichas"), "url": "#curada"},
        consultada("aspca-plantas", "ASPCA: plantas tóxicas e não tóxicas"),
        consultada("msd-vet-plantas", "Manual Veterinário MSD: plantas tóxicas"),
        consultada("mma-portaria-1783-2026", "Portaria MMA 1.783/2026: espécies ameaçadas"),
    ]
    for id_ in sem_data(entradas):
        print(f"AVISO: versoes.json sem data para '{id_}'; a entrada foi omitida", file=sys.stderr)
    versoes = montar_versoes(entradas)
    (saida / "versoes.json").write_text(json.dumps(versoes, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return versoes


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--saida", type=Path, default=RAIZ / "site" / "dados")
    ap.add_argument("--curadoria", type=Path, default=RAIZ / "curadoria")
    ap.add_argument("--catalogo", type=Path, default=RAIZ / "data" / "catalogo.sqlite")
    ap.add_argument("--raw", type=Path, default=RAIZ / "data" / "raw")
    ap.add_argument("--so-malhas", action="store_true", help="gera apenas site/dados/malhas/")
    ap.add_argument("--so-versoes", action="store_true", help="gera apenas site/dados/versoes.json")
    args = ap.parse_args()
    if args.so_versoes:
        v = gerar_versoes(RAIZ, args.catalogo, args.raw, args.curadoria, args.saida)
        print(f"versoes.json: {len(v)} bases")
        return 0
    if args.so_malhas:
        tamanhos = gerar_malhas(args.raw, args.saida)
        print(f"{len(tamanhos)} arquivos de malha, {sum(tamanhos.values())} bytes")
        return 0
    conferir_catalogo(args.catalogo, args.curadoria)
    ameacadas = carregar_ameacadas(args.curadoria / "pesquisa" / "ameacadas.csv")
    n = exportar(args.curadoria / "fichas", args.curadoria / "fontes.yaml", args.saida,
                 partial(get_especie, args.catalogo), ameacadas)
    print(f"{n} fichas curadas exportadas para {args.saida}")
    print(f"{exportar_fontes_regras(args.curadoria / 'fontes.yaml', args.saida)} fontes das regras (Sobre)")
    print(f"{exportar_trocas(args.curadoria, args.saida)} trocas (Troque por uma nativa)")
    curadas = json.loads((args.saida / "curadas.json").read_text(encoding="utf-8"))
    fotos_path = args.raw / "fotos_catalogo.json"
    fotos = ({k: v for k, v in json.loads(fotos_path.read_text(encoding="utf-8")).items() if not k.startswith("_")}
             if fotos_path.exists() else None)
    centroides = carregar_centroides(args.raw / "centroides.json")
    coletados = carregar_coletados(args.curadoria / "nomes-coletados.json")
    ne, nm = exportar_catalogo(args.catalogo, {c["id"]: c["slug"] for c in curadas},
                               ameacadas, centroides, args.saida, fotos,
                               populares_curadas={c["id"]: c["popular"] for c in curadas},
                               coletados=coletados)
    print(f"{exportar_nomes(args.curadoria, args.catalogo, coletados, args.saida)} nomes divididos")
    enderecos = {e["curada"]: e["slug"] for bloco in (args.saida / "catalogo").glob("[0-9]*.json")
                 for e in json.loads(bloco.read_text(encoding="utf-8")) if e.get("curada")}
    print(f"{registrar_enderecos(args.saida, enderecos)} endereços de ficha levam à página da espécie")
    padrao, _ = carregar_ofensivos(args.curadoria / "nomes-ofensivos.json")  # a busca acha por eles, mas não os escreve
    (args.saida / "nomes-ofensivos.json").write_text(json.dumps({"padrao": padrao.pattern}) + "\n", encoding="utf-8")
    (args.saida / "biomas-extra.json").write_text(json.dumps(
        fontes_de_bioma(carregar_biomas_extra(args.curadoria / "biomas-extra.json")), ensure_ascii=False, indent=1) + "\n",
        encoding="utf-8")
    mudas = carregar_mudas(args.curadoria / "mudas")
    (args.saida / "mudas.json").write_text(json.dumps(mudas, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(mudas)} programas de mudas")
    print(f"{ne} espécies e {nm} municípios exportados")
    print(f"mapa.json: {gerar_mapa(args.raw, args.saida)} bytes")
    print(f"versoes.json: {len(gerar_versoes(RAIZ, args.catalogo, args.raw, args.curadoria, args.saida))} bases")
    return 0


if __name__ == "__main__":
    sys.exit(main())
