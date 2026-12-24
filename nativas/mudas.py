"""Programas públicos que doam, vendem ou trocam mudas e sementes (curadoria/mudas/*.json)."""
from __future__ import annotations

import json
import re
from datetime import date
from pathlib import Path

from nativas.catalogo import normalizar
from nativas.ibge import UF_POR_CODIGO

ACOES = ("doa", "vende", "troca")
TEXTOS = ("quem", "limite", "como", "documentos", "onde", "aviso")
CELULAR = re.compile(r"\b9\s?\d{4}[-\s]?\d{4}\b")
# número de atendimento do órgão, publicado por ele: "WhatsApp (69) 99999-9999", "WhatsApp da secretaria, (82) …"
WHATSAPP = re.compile(r"WhatsApp[^()\d;.]{0,40}\(\d{2}\) 9\d{4}-\d{4}")
EMAIL_COMUM = re.compile(r"@(gmail|hotmail|outlook|yahoo|uol|bol|terra|icloud)\b", re.I)


def _conferir(p: dict) -> None:
    onde = f"{p.get('nome')} ({p.get('municipio') or p.get('uf')})"
    if p["uf"] not in UF_POR_CODIGO.values():
        raise ValueError(f"UF desconhecida: {onde}")
    if not p["nome"] or not p["orgao"]:
        raise ValueError(f"sem nome ou órgão: {onde}")
    if not p["acao"] or not set(p["acao"]) <= set(ACOES):
        raise ValueError(f"ação desconhecida: {onde}: {p['acao']}")
    if not p["url"].startswith("http"):
        raise ValueError(f"sem página oficial: {onde}")
    date.fromisoformat(p["conferido_em"])
    texto = " ".join(p.get(c) or "" for c in TEXTOS)
    if CELULAR.search(WHATSAPP.sub("", texto)) or EMAIL_COMUM.search(texto):
        raise ValueError(f"celular ou e-mail pessoal: {onde}")


def carregar_mudas(pasta: Path) -> list[dict]:
    """Só os que a revisão mandou publicar, por UF; em cada uma, o do estado inteiro vem antes das cidades."""
    programas = []
    for arquivo in sorted(Path(pasta).glob("*.json")):
        for p in json.loads(arquivo.read_text(encoding="utf-8"))["programas"]:
            if not p["publicar"]:
                continue
            _conferir(p)
            programas.append({
                "nome": p["nome"], "orgao": p["orgao"], "uf": p["uf"], "municipio": p.get("municipio") or None,
                "acao": [a for a in ACOES if a in p["acao"]], **{c: p.get(c) or None for c in TEXTOS},
                "url": p["url"], "conferido_em": p["conferido_em"],
            })
    return sorted(programas, key=lambda p: (p["uf"], p["municipio"] is not None, normalizar(p["municipio"] or ""),
                                            normalizar(p["nome"])))
