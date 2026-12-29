"""De quando são os dados: monta site/dados/versoes.json (mostrado só na página Sobre).

Cada data vem de algo registrado (meta do catálogo, metadado do shapefile, arquivo de download das malhas,
histórico do git). Item sem data derivável fica de fora; nada é inventado.
"""
from __future__ import annotations

import datetime
import json
import re
import sqlite3
import subprocess
import sys
from contextlib import closing
from pathlib import Path

ISO = re.compile(r"^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?)?$")
# O que a data significa (o site escreve o rótulo): baixada, edicao, consultada, revisada, atualizada.
# baixada/consultada/revisada/atualizada são ações do próprio site ("baixamos em", "consultamos em"…).
TIPOS = ("baixada", "edicao", "consultada", "revisada", "atualizada")


def montar_versoes(entradas: list[dict]) -> list[dict]:
    """Mantém a ordem recebida, descarta entradas sem data e grava a data como AAAA-MM-DD."""
    saida = []
    for e in entradas:
        if not e.get("data"):
            continue
        if not ISO.match(e["data"]):
            raise ValueError(f"data fora do formato ISO em {e['id']}: {e['data']}")
        if e.get("tipo") not in TIPOS:
            raise ValueError(f"tipo de data desconhecido em {e['id']}: {e.get('tipo')}")
        item = {"id": e["id"], "nome": e["nome"], "tipo": e["tipo"], "data": e["data"][:10]}
        if e.get("detalhe"):
            item["detalhe"] = e["detalhe"]
        item["url"] = e["url"]
        saida.append(item)
    return saida


def sem_data(entradas: list[dict]) -> list[str]:
    """Ids das entradas que `montar_versoes` vai descartar por falta de data."""
    return [e["id"] for e in entradas if not e.get("data")]


def versao_flora(db: Path, eml: Path) -> dict:
    """Data do download (meta do catálogo) e versão do recurso IPT (packageId do eml.xml), se houver."""
    with closing(sqlite3.connect(db)) as con:
        meta = dict(con.execute("select chave, valor from meta"))
    detalhe = None
    if Path(eml).exists():
        m = re.search(r'packageId="[^"/]*/v([\d.]+)"', Path(eml).read_text(encoding="utf-8"))
        if m:
            detalhe = f"versão {m.group(1)} do recurso"
    return {"data": (meta.get("flora_baixada_em") or "")[:10] or None, "detalhe": detalhe,
            "url": meta.get("flora_fonte")}


def versao_kew(endemismo: Path) -> dict:
    """Dia e versão da tabela do Kew usada por scripts/conferir_endemismo.py. A licença CC BY pede o crédito."""
    d = json.loads(Path(endemismo).read_text(encoding="utf-8"))
    versao = datetime.date.fromisoformat(d["versao"]).strftime("%d/%m/%Y")
    return {"data": d["lida_em"], "detalhe": f"versão de {versao}, licença CC BY 3.0", "url": "https://sftp.kew.org/pub/data-repositories/WCVP/"}


def data_malhas(pasta: Path) -> str | None:
    """Data do download mais antiga entre as malhas registradas em baixado_em.json."""
    arq = Path(pasta) / "baixado_em.json"
    if not arq.exists():
        return None
    datas = [v["baixado_em"] for v in json.loads(arq.read_text(encoding="utf-8")).values() if v.get("baixado_em")]
    return min(datas) if datas else None


def data_biomas(pasta: Path) -> str | None:
    """Data de criação gravada no metadado do shapefile de biomas do IBGE (AAAAMMDD)."""
    xml = Path(pasta) / "lm_bioma_250.shp.xml"
    if not xml.exists():
        return None
    m = re.search(r"<CreaDate>(\d{4})(\d{2})(\d{2})</CreaDate>", xml.read_text(encoding="utf-8"))
    return "-".join(m.groups()) if m else None


def _git(raiz: Path, *args: str) -> str:
    return subprocess.run(["git", "-C", str(raiz), *args], check=True, capture_output=True, text=True).stdout


def data_primeira_aparicao(raiz: Path, id_fonte: str, arquivos: list[str]) -> str | None:
    """Data do commit que primeiro trouxe `id: <id_fonte>` a algum dos `arquivos` (histórico do git)."""
    saida = _git(raiz, "log", "--reverse", "--format=%as", "-E", f'-G^(- id: {re.escape(id_fonte)}|\\s*"id": "{re.escape(id_fonte)}",?)$',
                  "--", *arquivos).split()
    return saida[0] if saida else None


def data_ultimo_commit(raiz: Path, caminho: str) -> str | None:
    saida = _git(raiz, "log", "-1", "--format=%as", "--", caminho).strip()
    return saida or None


def data_arquivo(path: Path) -> str | None:
    path = Path(path)
    if not path.exists():
        return None
    return datetime.date.fromtimestamp(path.stat().st_mtime).isoformat()


def data_fotos(raw: Path) -> str | None:
    """Dia da última rodada de scripts/fotos_catalogo.py (fotos_catalogo_em.json). Sem esse metadado
    (cache antigo), cai na data do arquivo fotos_catalogo.json, com AVISO: ela muda com qualquer cópia."""
    raw = Path(raw)
    meta = raw / "fotos_catalogo_em.json"
    if meta.exists():
        data = json.loads(meta.read_text(encoding="utf-8")).get("atualizado_em")
        if data:
            return data
    data = data_arquivo(raw / "fotos_catalogo.json")
    if data:
        print(f"AVISO: {meta.name} não existe; a data das fotos é a do arquivo fotos_catalogo.json ({data}). "
              "Rode scripts/fotos_catalogo.py para registrar a data da rodada.", file=sys.stderr)
    return data
