"""Vigia de fontes: descobre, só com HTTP (sem modelo de linguagem), se uma fonte-chave mudou.

Uma `Marca` é um dicionário com o que foi observado numa fonte: `versao` (IPT), `etag`, `modificado`
(Last-Modified) ou `hash` (do texto normalizado da página ou dos bytes do arquivo). `erro` marca
fonte fora do ar: é aviso, nunca mudança. O HTTP entra por `get(url, cabecalho=False)`, que devolve algo
com `status_code`, `headers` (chaves em minúsculas), `text` e `content`; nos testes é falso.
"""
from __future__ import annotations

import hashlib
import json
import re
from dataclasses import dataclass
from html.parser import HTMLParser
from typing import Callable, Iterable

Marca = dict
# Do campo mais confiável para o menos: o primeiro presente nas duas marcas decide.
ORDEM_CAMPOS = ("versao", "etag", "modificado", "hash")
METODOS = ("ipt", "cabecalhos", "pagina", "json")


@dataclass(frozen=True)
class FonteVigiada:
    id: str
    url: str
    metodo: str
    fonte: str | None = None  # id em fontes.yaml que as fichas citam, se diferente de `id`
    nome: str = ""
    nota: str = ""
    desde: str | None = None  # `pagina`: só conta o texto entre `desde` e `ate`, para menu novo não virar alarme
    ate: str | None = None

    @property
    def fonte_id(self) -> str:
        return self.fonte or self.id


@dataclass(frozen=True)
class Mudanca:
    fonte_id: str  # id da fonte como as fichas a citam
    vigia_id: str
    campo: str
    antes: str | None
    depois: str | None


# ---- normalização -----------------------------------------------------------------------------------

_MESES = (r"jan(?:uary|eiro)?|feb(?:ruary)?|fev(?:ereiro)?|mar(?:ch|ço)?|apr(?:il)?|abr(?:il)?|may|mai(?:o)?|"
          r"jun(?:e|ho)?|jul(?:y|ho)?|aug(?:ust)?|ago(?:sto)?|sep(?:tember)?|set(?:embro)?|oct(?:ober)?|"
          r"out(?:ubro)?|nov(?:ember|embro)?|dec(?:ember)?|dez(?:embro)?")
_DATAS = [
    re.compile(r"\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?"),
    re.compile(r"\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}"),
    re.compile(rf"(?:{_MESES})\.?\s+\d{{1,2}}(?:st|nd|rd|th)?,?\s+\d{{4}}", re.I),
    re.compile(rf"\d{{1,2}}(?:º)?\s+(?:de\s+)?(?:{_MESES})\.?(?:\s+de)?\s+\d{{4}}", re.I),
    re.compile(r"\d{1,2}(?:h\d{0,2}|:\d{2}(?::\d{2})?)(?:\s?[ap]\.?m\.?)?", re.I),
    re.compile(r"(?:©|&copy;|\(c\))\s*(?:19|20)\d{2}(?:\s*[-–]\s*(?:19|20)\d{2})?", re.I),
]
_IGNORAR = {"script", "style", "noscript", "svg", "template", "footer", "nav"}


class _Texto(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.partes: list[str] = []
        self._fundo = 0

    def handle_starttag(self, tag, attrs):
        if tag in _IGNORAR:
            self._fundo += 1

    def handle_endtag(self, tag):
        if tag in _IGNORAR and self._fundo:
            self._fundo -= 1

    def handle_data(self, data):
        if not self._fundo:
            self.partes.append(data)


def normalizar_texto(html: str) -> str:
    """Texto visível da página sem scripts, estilos, rodapé/menu, datas, horas e espaços repetidos."""
    p = _Texto()
    p.feed(html)
    p.close()
    texto = " ".join(p.partes)
    for rx in _DATAS:
        texto = rx.sub(" ", texto)
    return re.sub(r"\s+", " ", texto).strip()


def _sha(dados: bytes | str) -> str:
    if isinstance(dados, str):
        dados = dados.encode()
    return hashlib.sha256(dados).hexdigest()


# ---- checagem ---------------------------------------------------------------------------------------

def _erro(msg: str) -> Marca:
    return {"erro": msg}


def _cabecalhos(r) -> Marca:
    m = {}
    if r.headers.get("etag"):
        m["etag"] = r.headers["etag"]
    if r.headers.get("last-modified"):
        m["modificado"] = r.headers["last-modified"]
    return m


def checar(fonte: FonteVigiada, get: Callable) -> Marca:
    """Uma requisição por fonte (duas se o servidor recusa HEAD ou não dá ETag/Last-Modified)."""
    try:
        if fonte.metodo == "cabecalhos":
            r = get(fonte.url, True)
            if r.status_code >= 400:
                r = get(fonte.url, False)
            if r.status_code >= 400:
                return _erro(f"HTTP {r.status_code}")
            m = _cabecalhos(r)
            if m:
                return m
            r = get(fonte.url, False)
            return {"hash": _sha(r.content)} if r.status_code < 400 else _erro(f"HTTP {r.status_code}")
        r = get(fonte.url, False)
        if r.status_code >= 400:
            return _erro(f"HTTP {r.status_code}")
        if fonte.metodo == "ipt":
            achou = re.search(r'packageId="[^"]*/v(\d+(?:\.\d+)*)"', r.text)
            return {"versao": achou.group(1)} if achou else _erro("versão não encontrada no EML")
        if fonte.metodo == "pagina":
            texto = normalizar_texto(r.text)
            a = texto.find(fonte.desde) if fonte.desde else 0
            b = texto.find(fonte.ate, a) if fonte.ate and a >= 0 else len(texto)
            if a < 0 or b < 0:
                return _erro("o trecho vigiado não está mais na página")
            return {"hash": _sha(texto[a:b])}
        if fonte.metodo == "json":
            try:
                return {"hash": _sha(json.dumps(json.loads(r.text), sort_keys=True, ensure_ascii=False))}
            except ValueError:
                return {"hash": _sha(r.content)}
        return _erro(f"método desconhecido: {fonte.metodo}")
    except Exception as e:  # rede fora, DNS, timeout: aviso, nunca mudança
        return _erro(f"{type(e).__name__}: {e}")


def comparar(estado_antigo: dict, marcas: dict, citadas: dict | None = None) -> list[Mudanca]:
    """Mudanças reais. Sem estado antigo (fonte nova) ou com erro de rede, não há mudança.

    `citadas` mapeia id do vigia -> id da fonte citada nas fichas (padrão: o mesmo id).
    """
    citadas = citadas or {}
    saida = []
    for id_, nova in marcas.items():
        antiga = estado_antigo.get(id_)
        if not antiga or "erro" in nova or "erro" in antiga:
            continue
        for campo in ORDEM_CAMPOS:
            if campo in antiga and campo in nova:
                if antiga[campo] != nova[campo]:
                    saida.append(Mudanca(citadas.get(id_, id_), id_, campo, antiga[campo], nova[campo]))
                break
    return saida


def avisos(marcas: dict) -> dict[str, str]:
    return {i: m["erro"] for i, m in marcas.items() if "erro" in m}


def _ids_citados(no) -> Iterable[str]:
    if isinstance(no, dict):
        if isinstance(no.get("fonte_id"), str):
            yield no["fonte_id"]
        for v in no.values():
            yield from _ids_citados(v)
    elif isinstance(no, list):
        for v in no:
            yield from _ids_citados(v)


def fichas_afetadas(mudancas: list[Mudanca], fontes_json: list[dict], fichas: dict[str, dict]) -> dict[str, list[str]]:
    """{fonte_id: [slugs das fichas que a citam]}, lendo as citações das fichas curadas.

    `fontes_json` (site/dados/fontes.json) só serve para a ordem estável do relatório; uma fonte que
    nenhuma ficha cita aparece com lista vazia.
    """
    citacoes = {slug: set(_ids_citados(f)) for slug, f in fichas.items()}
    ordem = {f["id"]: i for i, f in enumerate(fontes_json)}
    ids = sorted({m.fonte_id for m in mudancas}, key=lambda i: (ordem.get(i, len(ordem)), i))
    return {i: sorted(s for s, c in citacoes.items() if i in c) for i in ids}


def links_quebrados(fontes: list[dict], get: Callable) -> list[dict]:
    """URLs de fontes.json que respondem >= 400 (ou não respondem: status None). HEAD, depois GET."""
    ruins = []
    for f in fontes:
        status = None
        try:
            r = get(f["url"], True)
            if r.status_code >= 400:
                r = get(f["url"], False)
            status = r.status_code
        except Exception:
            pass
        if status is None or status >= 400:
            ruins.append({"id": f["id"], "url": f["url"], "status": status})
    return ruins


def relatorio(mudancas: list[Mudanca], afetadas: dict[str, list[str]], avisos_: dict[str, str],
              quebrados: list[dict] | None) -> str:
    L = ["# Vigia de fontes", ""]
    if mudancas:
        L += ["## Fontes que mudaram", ""]
        for m in mudancas:
            fichas = afetadas.get(m.fonte_id, [])
            L.append(f"- `{m.fonte_id}` ({m.campo} mudou) — {len(fichas)} ficha(s) citam")
            if fichas:
                L.append("  - " + ", ".join(fichas))
        L += ["", "Próximo passo: pedir a curadoria só dessas fichas (ver `curadoria/README.md`, "
              "\"Vigia de fontes\"), exportar o site e rodar `python scripts/vigiar_fontes.py --gravar`.", ""]
    else:
        L += ["Nenhuma fonte vigiada mudou.", ""]
    if avisos_:
        L += ["## Avisos (fontes que não responderam; não contam como mudança)", ""]
        L += [f"- `{i}`: {a}" for i, a in avisos_.items()] + [""]
    if quebrados is not None:
        L += ["## Links quebrados", ""]
        L += [f"- `{q['id']}` — {q['status'] or 'sem resposta'} — {q['url']}" for q in quebrados] or ["Nenhum."]
        L.append("")
    return "\n".join(L)
