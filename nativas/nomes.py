"""Nomes populares que a Flora não dá diretamente à espécie: limpeza e junção das fontes."""
from __future__ import annotations

import json
import re
from collections import defaultdict
from dataclasses import replace
from difflib import SequenceMatcher
from pathlib import Path
from typing import Iterable

from nativas.catalogo import normalizar
from nativas.flora import INFRAESPECIFICOS, Especie, _linhas

# Dizem o grupo, não a planta
GENERICOS = {"arvore", "arbusto", "bambu", "begonia", "bromelia", "cacto", "capim", "cipo", "erva", "erva daninha",
             "flor", "grama", "mato", "musgo", "orquidea", "palmeira", "planta", "samambaia", "trepadeira"}


# Erros de digitação na lista da Flora → a forma que as outras fontes trazem
GRAFIAS = {"pararsita-amarela": "parasita-amarela", "espiga-de": "espiga-de-ouro", "fruta-de-paraó": "fruta-de-faraó",
           "olhio-de-boi": "olho-de-boi", "pao-d'arco": "pau-d'arco", "pao-d'arco-amarelo": "pau-d'arco-amarelo",
           "aipe": "aipé", "buganvilia": "buganvília", "cipo-pincel": "cipó-pincel", "ora-pro-nobis": "ora-pro-nóbis",
           "amendoinzero": "amendoinzeiro", "caroba-muuda": "caroba-miúda", "largatissa": "lagartixa"}


def carregar_ofensivos(path: Path) -> tuple[re.Pattern, dict[int, list[str]]]:
    """curadoria/nomes-ofensivos.json: o padrão dos nomes que não mostramos e os que as fichas deixaram de fora."""
    dados = json.loads(Path(path).read_text(encoding="utf-8"))
    return re.compile(dados["padrao"]), {int(i): n for i, n in dados["so_busca"].items()}


def carregar_errados(path: Path) -> dict[int, list[str]]:
    """curadoria/nomes-errados.json: {id: nomes} que a Flora ou as fontes juntadas dão à espécie e não são nome
    dela no Brasil (outra língua sem aviso, erro de escrita)."""
    return {int(i): n for i, n in json.loads(Path(path).read_text(encoding="utf-8")).items()}


def e_ofensivo(nome: str, padrao: re.Pattern) -> bool:
    return bool(padrao.search(re.sub(r"[^a-z0-9]+", " ", normalizar(nome))))


def _grafia(nome: str) -> str:
    """O nome sem os erros de digitação da Flora: grafia trocada e hífen repetido ("pau---rosa")."""
    nome = re.sub(r"\s*[-–—][-–—\s]*", "-", nome).lower()
    return GRAFIAS.get(nome, nome)


def arrumar_nomes(especies: list[Especie], padrao: re.Pattern,
                  errados: dict[int, list[str]] | None = None) -> tuple[list[Especie], dict[int, list[str]]]:
    """Corrige as grafias quebradas e os hífens repetidos e tira da lista mostrada os nomes ofensivos e os
    errados; estes voltam no segundo valor, só para a busca."""
    saida, so_busca = [], {}
    for e in especies:
        ruins = {normalizar(n) for n in (errados or {}).get(e.id, [])}
        fora = [n for n in e.nomes_populares if e_ofensivo(n, padrao) or normalizar(n) in ruins]
        nomes = tuple(dict.fromkeys(_grafia(n) for n in e.nomes_populares if n not in fora))
        if fora:
            so_busca[e.id] = fora
        saida.append(e if nomes == e.nomes_populares else replace(e, nomes_populares=nomes))
    return saida, so_busca


def _parecida(a: str, b: str) -> bool:
    return SequenceMatcher(None, a, b).ratio() >= 0.85


def limpar_nome(bruto: str, cientifico: str, vocabulario: set[str]) -> str | None:
    """O nome na grafia do catálogo (minúsculas, com hífens), ou None se não serve.

    Sai o nome genérico e o que só traduz o nome científico ("neomarica", "pau-ferro-ferrea"). A palavra
    parecida com o gênero ou o epíteto fica quando a Flora já a usa em nome popular (`vocabulario`): ingá, guaviroba.
    """
    nome = re.sub(r"[\s-]+", "-", bruto.strip(" .,;-").lower()).replace("’", "'").replace("pêlo", "pelo")
    chave = normalizar(nome)
    if not 3 <= len(nome) <= 45 or not re.fullmatch(r"[a-zà-ÿ'-]+", nome) or chave in GENERICOS:
        return None
    if chave == normalizar(cientifico):
        return None
    for palavra in chave.split():
        if len(palavra) >= 5 and palavra not in vocabulario \
                and any(_parecida(palavra, normalizar(p)) for p in cientifico.split()[:2]):
            return None
    return nome


def vocabulario_da_flora(especies: Iterable[Especie]) -> set[str]:
    return {p for e in especies for n in e.nomes_populares for p in normalizar(n).split()}


def nomes_de_sinonimos(dwca_dir: Path) -> dict[int, list[str]]:
    """Nomes em português que a Flora dá a sinônimos, subespécies e variedades, pelo id da espécie aceita."""
    dwca_dir = Path(dwca_dir)
    taxons = {r["id"]: r for r in _linhas(dwca_dir / "taxon.txt")}

    def especie(i: str) -> int | None:
        for _ in range(5):
            t = taxons.get(i)
            if t is None:
                return None
            if t["taxonomicStatus"] == "NOME_ACEITO" and t["taxonRank"] == "ESPECIE":
                return int(i)
            i = t["acceptedNameUsageID"] or (t["parentNameUsageID"] if t["taxonRank"] in INFRAESPECIFICOS else "")
        return None

    nomes: dict[int, list[str]] = defaultdict(list)
    for r in _linhas(dwca_dir / "vernacularname.txt"):
        nome = (r["vernacularName"] or "").strip()
        if not nome or r["language"] not in ("PORTUGUES", ""):
            continue
        alvo = especie(r["id"])
        if alvo is not None and str(alvo) != r["id"] and nome not in nomes[alvo]:
            nomes[alvo].append(nome)
    return dict(nomes)


def juntar(especies: list[Especie], fontes: list[tuple[str, dict[int, list[str]]]]) -> dict[int, dict[str, str]]:
    """{id: {nome: fonte}} só com o que falta, na ordem das fontes; a primeira que traz o nome fica com ele."""
    vocabulario = vocabulario_da_flora(especies)
    saida: dict[int, dict[str, str]] = {}
    for e in especies:
        vistos = {normalizar(n) for n in e.nomes_populares}
        novos: dict[str, str] = {}
        for fonte, nomes in fontes:
            for bruto in nomes.get(e.id, []):
                nome = limpar_nome(bruto, e.nome, vocabulario)
                if nome and normalizar(nome) not in vistos:
                    vistos.add(normalizar(nome))
                    novos[nome] = fonte
        if novos:
            saida[e.id] = novos
    return saida


def carregar_coletados(path: Path) -> dict:
    """curadoria/nomes-coletados.json: {"fontes": {chave: {titulo, url}}, "especies": {id: {nome: chave}}}.
    Chave "inat:<taxon>" usa a fonte "inat" com a página do táxon."""
    dados = json.loads(Path(path).read_text(encoding="utf-8"))
    for i, nomes in dados["especies"].items():
        for nome, chave in nomes.items():
            if chave.split(":")[0] not in dados["fontes"]:
                raise ValueError(f"nome popular sem fonte: {nome} ({i})")
    return dados


def fontes_da_especie(dados: dict, especie_id: int) -> list[dict]:
    """As fontes (título e URL) dos nomes coletados de uma espécie, sem repetir."""
    saida = []
    for chave in dict.fromkeys(dados["especies"].get(str(especie_id), {}).values()):
        base, _, taxon = chave.partition(":")
        fonte = dados["fontes"][base]
        saida.append({"titulo": fonte["titulo"], "url": fonte["url"].replace("{taxon}", taxon)})
    return saida


def aplicar_coletados(especies: list[Especie], dados: dict, curadas: set[int]) -> tuple[list[Especie], dict[int, list[str]]]:
    """Põe os nomes coletados nas espécies. Nas que têm ficha, onde cada nome mostrado tem a citação na ficha, só os
    da própria Flora entram na lista; os outros vão no segundo valor, só para a busca."""
    saida, so_busca = [], {}
    for e in especies:
        nomes = dados["especies"].get(str(e.id), {})
        mostrar = [n for n, f in nomes.items() if e.id not in curadas or f == "flora"]
        resto = [n for n in nomes if n not in mostrar]
        if resto:
            so_busca[e.id] = resto
        saida.append(replace(e, nomes_populares=(*e.nomes_populares, *mostrar)) if mostrar else e)
    return saida, so_busca
