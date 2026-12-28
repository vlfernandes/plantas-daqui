"""Vigia de fontes: só HTTP, sem modelo de linguagem, sem tokens.

Uso: python scripts/vigiar_fontes.py [--gravar] [--links] [--saida relatorio.md]

Compara cada fonte de curadoria/vigia.yaml com curadoria/vigia-estado.json (commitado) e lista as que
mudaram e as fichas que as citam. Só precisa de arquivos versionados (nada de data/).
Código de saída: 0 sem mudança, 10 com mudança (ou, com --links, link quebrado), 1 erro.
--gravar grava as marcas atuais em vigia-estado.json (as fontes que não responderam mantêm a marca antiga).
"""
from __future__ import annotations

import argparse
import concurrent.futures as cf
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

import httpx  # noqa: E402
import yaml  # noqa: E402

from nativas.vigia import (  # noqa: E402
    METODOS, FonteVigiada, avisos, checar, comparar, fichas_afetadas, links_quebrados, relatorio,
)

USER_AGENT = "plantasdaqui-vigia/1.0"


def get_http(cliente: httpx.Client):
    def get(url: str, cabecalho: bool = False):
        try:
            return cliente.request("HEAD" if cabecalho else "GET", url)
        except httpx.TransportError:  # alguns servidores públicos engasgam; uma segunda tentativa basta
            return cliente.request("HEAD" if cabecalho else "GET", url)

    return get


def carregar_fontes(caminho: Path) -> list[FonteVigiada]:
    brutas = yaml.safe_load(caminho.read_text(encoding="utf-8"))["fontes"]
    fontes = [FonteVigiada(**f) for f in brutas]
    ids = [f.id for f in fontes]
    if len(set(ids)) != len(ids):
        raise ValueError("ids repetidos em vigia.yaml")
    ruins = [f.id for f in fontes if f.metodo not in METODOS]
    if ruins:
        raise ValueError(f"método desconhecido em vigia.yaml: {ruins}")
    return fontes


def main(argv: list[str] | None = None, get=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--gravar", action="store_true", help="grava o estado atual em vigia-estado.json")
    ap.add_argument("--links", action="store_true", help="confere se as URLs de fontes.json ainda respondem")
    ap.add_argument("--saida", type=Path, help="grava o relatório em Markdown neste arquivo")
    ap.add_argument("--curadoria", type=Path, default=RAIZ / "curadoria")
    ap.add_argument("--fontes-json", type=Path, default=RAIZ / "site" / "dados" / "fontes.json")
    a = ap.parse_args(argv)

    try:
        fontes = carregar_fontes(a.curadoria / "vigia.yaml")
        arq_estado = a.curadoria / "vigia-estado.json"
        estado = json.loads(arq_estado.read_text(encoding="utf-8")) if arq_estado.exists() else {}
        fontes_json = json.loads(a.fontes_json.read_text(encoding="utf-8"))
        fichas = {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in sorted((a.curadoria / "fichas").glob("*.json"))}
    except (OSError, ValueError, KeyError, TypeError) as e:
        print(f"erro: {e}", file=sys.stderr)
        return 1

    cliente = None
    if get is None:
        cliente = httpx.Client(headers={"User-Agent": USER_AGENT}, timeout=45, follow_redirects=True)
        get = get_http(cliente)
    try:
        with cf.ThreadPoolExecutor(8) as ex:
            marcas = dict(zip([f.id for f in fontes], ex.map(lambda f: checar(f, get), fontes)))
        mudancas = comparar(estado, marcas, {f.id: f.fonte_id for f in fontes})
        afetadas = fichas_afetadas(mudancas, fontes_json, fichas)
        quebrados = links_quebrados(fontes_json, get) if a.links else None
    finally:
        if cliente:
            cliente.close()

    aviso = avisos(marcas)
    texto = relatorio(mudancas, afetadas, aviso, quebrados)
    print(texto)
    if a.saida:
        a.saida.write_text(texto, encoding="utf-8")
    if len(aviso) == len(marcas):
        print("erro: nenhuma fonte respondeu (sem rede?)", file=sys.stderr)
        return 1
    if a.gravar:
        novo = {**estado, **{i: m for i, m in marcas.items() if "erro" not in m}}
        arq_estado.write_text(json.dumps(novo, indent=2, ensure_ascii=False, sort_keys=True) + "\n", encoding="utf-8")
    return 10 if mudancas or quebrados else 0


if __name__ == "__main__":
    sys.exit(main())
