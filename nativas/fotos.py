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


BRASIL = 6878  # place_id do Brasil no iNaturalist
FLORIDA, FRUTIFICANDO = 13, 14  # valores do termo 12 (fenologia) das anotações do iNaturalist


def _taxon_id(nome: str, get_json: Callable[[str], dict]) -> int | None:
    busca = get_json(f"{API}/taxa?q={quote(nome)}&rank=species&locale=pt-BR&per_page=10")
    taxon = next((r for r in busca.get("results", []) if r.get("name") == nome), None)
    return taxon["id"] if taxon else None


def candidatas_principal(
    nome: str,
    get_json: Callable[[str], dict] = _inat_get,
    sinonimos: list[str] = (),
    frutifera: bool = False,
    maximo: int = 3,
) -> list[Foto]:
    """Candidatas a foto principal: a primeira foto das observações do Brasil (grau de pesquisa) mais
    votadas, anotadas com flor (ou fruto antes, se frutífera), depois sem anotação. Uma por autor,
    só com licença livre na própria foto. A escolha final é conferida a olho."""
    taxon = next((t for t in (_taxon_id(n, get_json) for n in (nome, *sinonimos)) if t), None)
    if taxon is None:
        return []
    fases = [FRUTIFICANDO, FLORIDA] if frutifera else [FLORIDA]
    filtros = [f"&term_id=12&term_value_id={v}" for v in fases] + [""]
    fotos: list[Foto] = []
    autores: set = set()
    for filtro in filtros:
        obs = get_json(
            f"{API}/observations?taxon_id={taxon}&place_id={BRASIL}&quality_grade=research"
            f"&photo_license=cc0,cc-by,cc-by-sa{filtro}&order_by=votes&per_page=20"
        )
        for o in obs.get("results", []):
            autor = (o.get("user") or {}).get("id")
            primeira = (o.get("photos") or [None])[0]
            f = _foto(primeira) if primeira else None
            if not f or autor in autores or any(x.origem == f.origem for x in fotos):
                continue
            autores.add(autor)
            fotos.append(f)
            if len(fotos) >= maximo:
                return fotos
    return fotos


FASES = (("flor", f"&term_id=12&term_value_id={FLORIDA}"), ("fruto", f"&term_id=12&term_value_id={FRUTIFICANDO}"),
         ("", ""))


def candidatas_galeria(
    nome: str,
    get_json: Callable[[str], dict] = _inat_get,
    sinonimos: list[str] = (),
    maximo: int = 20,
    por_observacao: int = 2,
    por_autor: int = 5,
    lado_minimo: int = 500,
) -> list[dict]:
    """Candidatas a galeria da ficha: só observações com grau de pesquisa e licença livre na própria foto.

    Intercala as mais votadas com flor, com fruto e gerais, primeiro do Brasil; se não bastarem, do mundo
    todo. Devolve [{"foto": Foto, "fase": "flor"|"fruto"|"", "brasil": bool, "observacao": id}]. A escolha
    e a ordem finais são feitas a olho, em folhas de contato."""
    taxon = next((t for t in (_taxon_id(n, get_json) for n in (nome, *sinonimos)) if t), None)
    if taxon is None:
        return []
    escolhidas: list[dict] = []
    vistas: set[str] = set()
    autores: dict = {}

    def da_observacao(o: dict, fase: str, brasil: bool) -> list[dict]:
        autor = (o.get("user") or {}).get("id")
        novas = []
        for p in o.get("photos") or []:
            f = _foto(p)
            d = p.get("original_dimensions") or {}
            lados = [d[k] for k in ("width", "height") if d.get(k)]
            if not f or f.origem in vistas or (lados and min(lados) < lado_minimo):
                continue
            if len(novas) >= por_observacao or autores.get(autor, 0) >= por_autor:
                break
            vistas.add(f.origem)
            autores[autor] = autores.get(autor, 0) + 1
            novas.append({"foto": f, "fase": fase, "brasil": brasil, "observacao": o.get("id")})
        return novas

    for brasil in (True, False):
        filas = []
        for fase, filtro in FASES:
            lugar = f"&place_id={BRASIL}" if brasil else ""
            obs = get_json(
                f"{API}/observations?taxon_id={taxon}{lugar}&quality_grade=research"
                f"&photo_license=cc0,cc-by,cc-by-sa{filtro}&order_by=votes&per_page=30"
            )
            filas.append((fase, list(obs.get("results", []))))
        while any(fila for _, fila in filas):
            for fase, fila in filas:
                if fila:
                    escolhidas += da_observacao(fila.pop(0), fase, brasil)
                if len(escolhidas) >= maximo:
                    return escolhidas[:maximo]
    return escolhidas
