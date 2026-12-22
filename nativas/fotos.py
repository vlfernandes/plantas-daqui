"""Fotos com licença livre (cc0, cc-by, cc-by-sa) do iNaturalist."""
from __future__ import annotations

import time
from typing import Callable
from urllib.parse import quote

from nativas.ficha import Foto

API = "https://api.inaturalist.org/v1"
LICENCAS_OK = {"cc0", "cc-by", "cc-by-sa"}
USER_AGENT = "nativas-catalogo/0.1 (catalogo aberto de plantas nativas do Brasil)"

def criar_get_limitado(get_raw: Callable[[str], dict], intervalo: float = 1.0,
                       relogio: Callable[[], float] = time.monotonic,
                       dormir: Callable[[float], None] = time.sleep) -> Callable[[str], dict]:
    """Envolve `get_raw` para no máximo uma requisição por `intervalo` segundos."""
    ultima = [float("-inf")]

    def get(url: str) -> dict:
        espera = intervalo - (relogio() - ultima[0])
        if espera > 0:
            dormir(espera)
        ultima[0] = relogio()
        return get_raw(url)

    return get


def _http_get(url: str) -> dict:
    import httpx

    r = httpx.get(url, headers={"User-Agent": USER_AGENT}, timeout=20)
    r.raise_for_status()  # 429/5xx viram exceção: nunca podem passar por "sem foto"
    return r.json()


_inat_get = criar_get_limitado(_http_get)


def _medio(url: str) -> str:
    return url.replace("/square.", "/medium.").replace("/square", "/medium")


def _foto(p: dict) -> Foto | None:
    if p.get("license_code") not in LICENCAS_OK:
        return None
    url = p.get("medium_url") or _medio(p.get("url") or "")
    if not url:
        return None
    return Foto(
        url=url,
        autor=p.get("attribution") or "",
        licenca=p["license_code"],
        origem=f"https://www.inaturalist.org/photos/{p['id']}",
    )


def fotos_licenciadas(
    nome: str, get_json: Callable[[str], dict] = _inat_get, maximo: int = 5, sinonimos: list[str] = ()
) -> list[Foto]:
    """Fotos do nome aceito; se não houver nenhuma, tenta cada sinônimo (o iNaturalist usa taxonomia própria)."""
    for candidato in (nome, *sinonimos):
        fotos = _fotos_do_nome(candidato, get_json, maximo)
        if fotos:
            return fotos
    return []


def _fotos_do_nome(nome: str, get_json: Callable[[str], dict], maximo: int) -> list[Foto]:
    busca = get_json(f"{API}/taxa?q={quote(nome)}&rank=species&locale=pt-BR&per_page=10")
    taxon = next((r for r in busca.get("results", []) if r.get("name") == nome), None)
    if taxon is None:
        return []

    fotos: list[Foto] = []
    vistos: set[str] = set()

    def adicionar(p: dict) -> None:
        f = _foto(p)
        if f and f.origem not in vistos and len(fotos) < maximo:
            vistos.add(f.origem)
            fotos.append(f)

    detalhe = get_json(f"{API}/taxa/{taxon['id']}?locale=pt-BR")
    for tp in (detalhe.get("results") or [{}])[0].get("taxon_photos", []):
        adicionar(tp.get("photo", {}))

    if len(fotos) < maximo:
        obs = get_json(
            f"{API}/observations?taxon_id={taxon['id']}&photo_license=cc0,cc-by,cc-by-sa"
            f"&quality_grade=research&order_by=votes&per_page=10"
        )
        for o in obs.get("results", []):
            for p in o.get("photos", []):
                adicionar(p)
    return fotos
