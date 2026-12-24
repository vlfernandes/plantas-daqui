"""Biomas das espécies que a Flora e Funga do Brasil deixa sem bioma, por fontes externas.

Uso, a partir da raiz: PYTHONPATH=. python scripts/biomas_externos.py baixar | avaliar | gerar
- baixar:  registros de herbário do GBIF (espécies sem bioma e amostra de validação), retomável.
           Cache enxuto em data/raw/gbif_biomas/<id>.json. Até 3 conexões, com pausa entre pedidos.
- avaliar: aplica o método à amostra e mostra acertos e erros por corte.
- gerar:   grava curadoria/pesquisa/biomas-externos.json com o corte escolhido (CORTE).

Usa os polígonos completos do IBGE (Biomas 1:250.000), não os simplificados do site.
"""
from __future__ import annotations

import json
import math
import os
import random
import re
import sqlite3
import struct
import sys
import threading
import time
import unicodedata
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from nativas.flora import _linhas  # noqa: E402
from nativas.geo import BIOMAS  # noqa: E402
from nativas.ibge import UF_POR_CODIGO  # noqa: E402

API = "https://api.gbif.org/v1"
AGENTE = "biomas-plantas-nativas/1.0"
CATALOGO = RAIZ / "data/catalogo.sqlite"
FLORA = RAIZ / "data/raw/flora"
MALHA = RAIZ / "data/raw/biomas_250mil/lm_bioma_250"
CACHE = RAIZ / "data/raw/gbif_biomas"
SAIDA = RAIZ / "curadoria/pesquisa/biomas-externos.json"
CONEXOES, PAUSA, PAGINA, MAX_PAGINAS = 3, 0.5, 300, 10
SEMENTE = 20261223
KM_GRAU = 111.2

NOME_UF = {
    "acre": "AC", "alagoas": "AL", "amapa": "AP", "amazonas": "AM", "bahia": "BA", "ceara": "CE",
    "distrito federal": "DF", "espirito santo": "ES", "goias": "GO", "maranhao": "MA", "mato grosso": "MT",
    "mato grosso do sul": "MS", "minas gerais": "MG", "para": "PA", "paraiba": "PB", "parana": "PR",
    "pernambuco": "PE", "piaui": "PI", "rio de janeiro": "RJ", "rio grande do norte": "RN",
    "rio grande do sul": "RS", "rondonia": "RO", "roraima": "RR", "santa catarina": "SC", "sao paulo": "SP",
    "sergipe": "SE", "tocantins": "TO",
}
CULTIVO = re.compile(
    r"cultivad|cultivat|\bcult\.|in cult|\bcultiv\b|jardim|jardin|garden|\bhort[ou]|viveiro|estufa|greenhouse|"
    r"casa de vegeta|plantad[ao]|arboriza|paisagis|ornamenta[cç]|\bpra[cç]a\b|orquid[aá]rio|canteiro|"
    r"nursery|cole[cç][aã]o viva", re.I)
CAMPOS = ("key", "scientificName", "genericName", "specificEpithet", "decimalLatitude", "decimalLongitude",
          "coordinateUncertaintyInMeters", "stateProvince", "municipality", "locality", "habitat",
          "occurrenceRemarks", "establishmentMeans", "degreeOfEstablishment", "recordedBy", "recordNumber",
          "eventDate", "issues")


def autores(nome_cientifico: str) -> set[str]:
    """Sobrenomes (ou abreviaturas) dos autores de um nome, em minúsculas."""
    resto = nome_cientifico.split(" ", 2)[2] if nome_cientifico.count(" ") > 1 else ""
    return {p for p in sem_acento(resto).split() if len(p) >= 3}


def mesmo_autor(a: str, b: str) -> bool:
    x, y = autores(a), autores(b)
    return not x or not y or any(p.startswith(q) or q.startswith(p) for p in x for q in y)


def sem_acento(t: str | None) -> str:
    t = unicodedata.normalize("NFKD", t or "").encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", t).strip()


# ---- catálogo ---------------------------------------------------------------
def carregar_especies() -> dict[int, dict]:
    db = sqlite3.connect(f"file:{CATALOGO}?mode=ro", uri=True)
    return {i: {"id": i, "nome": n, "cientifico": c, "familia": f, "estados": json.loads(e), "biomas": json.loads(b)}
            for i, n, c, f, e, b in db.execute("select id,nome,nome_cientifico,familia,estados,biomas from especie")}


def carregar_nomes() -> tuple[dict[int, list[str]], dict[str, int]]:
    """Sinônimos com autor por id aceito; e binômio aceito -> id, para não misturar espécies."""
    sinonimos: dict[int, list[str]] = defaultdict(list)
    aceitos: dict[str, int] = {}
    for r in _linhas(FLORA / "taxon.txt"):
        if r["taxonRank"] != "ESPECIE" or r["kingdom"] != "Plantae":
            continue
        a = (r["acceptedNameUsageID"] or "").strip()
        if r["taxonomicStatus"] == "NOME_ACEITO":
            aceitos[f'{r["genus"]} {r["specificEpithet"]}'] = int(r["id"])
        elif r["taxonomicStatus"] == "SINONIMO" and a.isdigit() and "_" not in r["specificEpithet"]:
            sinonimos[int(a)].append(r["scientificName"])
    return sinonimos, aceitos


def amostras(especies: dict[int, dict]) -> dict[str, list[int]]:
    """Calibração e teste, sem repetição: em cada uma, 150 espécies pareadas às sem bioma (família e número de
    estados parecidos) e mais 25 do Pampa e 25 do Pantanal, raros demais no pareamento para serem medidos."""
    sorte = random.Random(SEMENTE)
    alvo = [e for e in sorted(especies.values(), key=lambda e: e["id"]) if not e["biomas"]]
    livres = {e["id"]: e for e in especies.values() if e["biomas"] and e["estados"]}
    saida = {}
    for parte in ("calibracao", "teste"):
        ids = []
        for a in sorte.sample(alvo, 150):
            n = len(a["estados"]) or 1
            cand = [e["id"] for e in livres.values() if e["familia"] == a["familia"] and abs(len(e["estados"]) - n) <= n // 4]
            cand = cand or [e["id"] for e in livres.values() if len(e["estados"]) == n]
            i = sorte.choice(sorted(cand))
            ids.append(i)
            del livres[i]
        for b in ("Pampa", "Pantanal"):
            extra = sorte.sample(sorted(i for i, e in livres.items() if b in e["biomas"]), 25)
            ids += extra
            for i in extra:
                del livres[i]
        saida[parte] = ids
    return saida


# ---- GBIF ---------------------------------------------------------------------
_local = threading.local()


def pedir(caminho: str, **params):
    import httpx

    if not hasattr(_local, "cliente"):
        _local.cliente = httpx.Client(headers={"User-Agent": AGENTE}, timeout=90)
    for espera in (10, 60, 180, None):
        try:
            time.sleep(PAUSA)
            r = _local.cliente.get(API + caminho, params=params)
            if r.status_code == 429 or r.status_code >= 500:
                raise httpx.HTTPError(f"HTTP {r.status_code}")
            r.raise_for_status()
            return r.json()
        except httpx.HTTPStatusError:
            raise
        except httpx.HTTPError:
            if espera is None:
                raise
            time.sleep(espera)


def baixar_especie(e: dict, sinonimos: list[str]) -> None:
    destino = CACHE / f'{e["id"]}.json'
    if destino.exists():
        return
    binomio = lambda n: " ".join(n.split()[:2])  # noqa: E731
    da_especie = {e["nome"], *map(binomio, sinonimos)}
    chaves: dict[int, str] = {}
    for nome in [e["cientifico"], *sinonimos]:
        m = pedir("/species/match", name=nome, kingdom="Plantae", strict="true")
        if m.get("matchType") != "EXACT" or m.get("rank") != "SPECIES" or m.get("canonicalName") != binomio(nome):
            continue
        chave, canonico = m["usageKey"], m["canonicalName"]
        # Nome que o GBIF põe sob outro: só sobe para o aceito se a Flora também o considera a mesma espécie
        if m.get("acceptedUsageKey") and m.get("species") in da_especie:
            chave, canonico = m["acceptedUsageKey"], m["species"]
        chaves.setdefault(chave, canonico)
    registros, total, truncado = {}, 0, False
    for chave in chaves:
        for p in range(MAX_PAGINAS):
            r = pedir("/occurrence/search", taxonKey=chave, country="BR", basisOfRecord="PRESERVED_SPECIMEN",
                      hasCoordinate="true", hasGeospatialIssue="false", limit=PAGINA, offset=p * PAGINA)
            if p == 0:
                total += r["count"]
            for x in r["results"]:
                d = {c: x[c] for c in CAMPOS if x.get(c) not in (None, "", [])}
                d["gadm"] = ((x.get("gadm") or {}).get("level1") or {}).get("name")
                registros[x["key"]] = d
            if r["endOfRecords"]:
                break
        else:
            truncado = True
    tmp = destino.with_suffix(".tmp")
    tmp.write_text(json.dumps({"id": e["id"], "nome": e["nome"], "chaves": chaves, "total": total, "truncado": truncado,
                               "baixado_em": time.strftime("%Y-%m-%d"), "registros": list(registros.values())},
                              ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, destino)


def baixar() -> None:
    CACHE.mkdir(parents=True, exist_ok=True)
    especies = carregar_especies()
    sinonimos, _ = carregar_nomes()
    am = amostras(especies)
    ids = am["calibracao"] + am["teste"] + [i for i, e in especies.items() if not e["biomas"]]
    feitos, falhas = 0, []

    def um(i):
        nonlocal feitos
        try:
            baixar_especie(especies[i], sinonimos.get(i, []))
        except Exception as erro:  # segue; uma nova execução retoma o que faltou
            falhas.append(i)
            print(f"falhou {i}: {erro!r}", flush=True)
        feitos += 1
        if feitos % 50 == 0:
            print(f"{feitos}/{len(ids)}", flush=True)

    with ThreadPoolExecutor(CONEXOES) as ex:
        list(ex.map(um, ids))
    print(f"fim: {len(ids)} espécies, {len(falhas)} falhas", flush=True)


# ---- polígonos do IBGE -----------------------------------------------------------
class Malha:
    """Ponto em polígono e distância até o bioma vizinho, com a malha completa e sem bibliotecas externas."""

    FAIXA, CELULA = 0.02, 0.1

    def __init__(self) -> None:
        nomes = self._nomes()
        self.faixas: dict[int, list] = defaultdict(list)
        self.celulas: dict[tuple[int, int], list] = defaultdict(list)
        dados = MALHA.with_suffix(".shp").read_bytes()
        pos, n = 100, 0
        while pos < len(dados):
            tamanho = struct.unpack(">i", dados[pos + 4:pos + 8])[0] * 2
            c = pos + 8
            pos = c + tamanho
            bioma = nomes[n]
            n += 1
            partes, pontos = struct.unpack("<2i", dados[c + 36:c + 44])
            if bioma not in BIOMAS:
                continue
            inicios = [*struct.unpack(f"<{partes}i", dados[c + 44:c + 44 + 4 * partes]), pontos]
            base = c + 44 + 4 * partes
            xy = struct.unpack(f"<{2 * pontos}d", dados[base:base + 16 * pontos])
            for a, b in zip(inicios, inicios[1:]):
                for k in range(a, b - 1):
                    s = (xy[2 * k], xy[2 * k + 1], xy[2 * k + 2], xy[2 * k + 3], bioma)
                    lo, hi = sorted((s[1], s[3]))
                    for f in range(math.floor(lo / self.FAIXA), math.floor(hi / self.FAIXA) + 1):
                        self.faixas[f].append(s)
                    x0, x1 = sorted((s[0], s[2]))
                    for i in range(math.floor(x0 / self.CELULA), math.floor(x1 / self.CELULA) + 1):
                        for j in range(math.floor(lo / self.CELULA), math.floor(hi / self.CELULA) + 1):
                            self.celulas[i, j].append(s)
        self.memoria: dict[tuple[float, float], tuple[str | None, float]] = {}

    @staticmethod
    def _nomes() -> list[str]:
        d = MALHA.with_suffix(".dbf").read_bytes()
        n, cab, tam = struct.unpack("<IHH", d[4:12])
        campos, p, off = {}, 32, 1
        while d[p] != 13:
            campos[d[p:p + 11].split(b"\0")[0].decode()] = (off, d[p + 16])
            off += d[p + 16]
            p += 32
        o, t = campos["Bioma"]
        return [d[cab + i * tam + o:cab + i * tam + o + t].decode("utf-8").strip() for i in range(n)]

    def _distancias(self, x: float, y: float) -> dict[str, float]:
        """km até a linha de cada bioma presente nas células vizinhas (raio de busca: pelo menos 20 km)."""
        kx = KM_GRAU * math.cos(math.radians(y))
        ci, cj = math.floor(x / self.CELULA), math.floor(y / self.CELULA)
        melhor: dict[str, float] = {}
        for i in range(ci - 2, ci + 3):
            for j in range(cj - 2, cj + 3):
                for x1, y1, x2, y2, b in self.celulas.get((i, j), ()):
                    ax, ay, bx, by = (x1 - x) * kx, (y1 - y) * KM_GRAU, (x2 - x) * kx, (y2 - y) * KM_GRAU
                    dx, dy = bx - ax, by - ay
                    q = dx * dx + dy * dy
                    t = max(0.0, min(1.0, -(ax * dx + ay * dy) / q)) if q else 0.0
                    d = math.hypot(ax + t * dx, ay + t * dy)
                    if d < melhor.get(b, 1e9):
                        melhor[b] = d
        return melhor

    def situar(self, lon: float, lat: float) -> tuple[str | None, float]:
        """(bioma, km até o bioma vizinho; 99 se não há vizinho perto). Até 2 km fora da linha da costa vale o mais próximo."""
        k = (round(lon, 5), round(lat, 5))
        if k not in self.memoria:
            cruz: Counter = Counter()
            for x1, y1, x2, y2, b in self.faixas.get(math.floor(lat / self.FAIXA), ()):
                if (y1 > lat) != (y2 > lat) and lon < (x2 - x1) * (lat - y1) / (y2 - y1) + x1:
                    cruz[b] += 1
            dentro = [b for b, n in cruz.items() if n % 2]
            dist = self._distancias(lon, lat)
            bioma = dentro[0] if len(dentro) == 1 else None
            if not dentro and dist:
                perto = min(dist, key=dist.get)
                bioma = perto if dist[perto] <= 2 else None
            self.memoria[k] = (bioma, min((d for b, d in dist.items() if b != bioma), default=99.0))
        return self.memoria[k]


# ---- método --------------------------------------------------------------------------
class Metodo:
    def __init__(self) -> None:
        self.malha = Malha()
        self.sinonimos, self.aceitos = carregar_nomes()
        db = sqlite3.connect(f"file:{CATALOGO}?mode=ro", uri=True)
        centros = json.loads((RAIZ / "data/raw/centroides.json").read_text(encoding="utf-8"))
        biomas = defaultdict(set)
        for g, b in db.execute("select geocodigo,bioma from municipio_bioma"):
            biomas[g].add(b)
        self.municipios = {(uf, sem_acento(n)): (biomas[g], centros.get(str(g)))
                           for g, n, uf in db.execute("select geocodigo,nome,uf from municipio")}

    def coletas(self, e: dict, usar_estados: bool = True, margem: float = 5.0) -> tuple[list[dict], Counter]:
        """Coletas aproveitáveis e a conta dos descartes por motivo."""
        dados = json.loads((CACHE / f'{e["id"]}.json').read_text(encoding="utf-8"))
        fora: Counter = Counter()
        nomes = defaultdict(list)
        for n in [e["cientifico"], *self.sinonimos.get(e["id"], [])]:
            nomes[" ".join(n.split()[:2])].append(n)
        vistos, boas = set(), []
        for r in dados["registros"]:
            motivo, local = self._examinar(r, e, nomes, usar_estados, margem)
            if motivo:
                fora[motivo] += 1
                continue
            quem = (sem_acento(re.split(r"[;|&]", r.get("recordedBy") or "")[0]).split() or [""])
            quem = max(quem, key=len)
            numero = re.sub(r"\D", "", r.get("recordNumber") or "")
            data = (r.get("eventDate") or "")[:10]
            sitio = (round(r["decimalLatitude"], 2), round(r["decimalLongitude"], 2))
            chaves = {("local", sitio, data)}  # mesma data e lugar = a mesma coleta, em outro herbário
            if quem and numero:
                chaves.add(("numero", quem, numero))
            if chaves & vistos:
                fora["duplicata"] += 1
                vistos |= chaves
                continue
            vistos |= chaves
            boas.append({"bioma": local[0], "sitio": (round(sitio[0] / 0.05), round(sitio[1] / 0.05)),
                         "uf": local[1], "key": r["key"],
                         "espinhaco": no_espinhaco(local[1], r["decimalLatitude"], r["decimalLongitude"])})
        return boas, fora

    def _examinar(self, r: dict, e: dict, nomes: dict, usar_estados: bool, margem: float):
        binomio = f'{r.get("genericName")} {r.get("specificEpithet")}'
        if self.aceitos.get(binomio, e["id"]) != e["id"]:
            return "outra espécie na Flora", None
        if binomio in nomes and not any(mesmo_autor(r.get("scientificName") or "", n) for n in nomes[binomio]):
            return "homônimo de outro autor", None
        if (r.get("establishmentMeans") or "").upper() in ("INTRODUCED", "MANAGED", "NATURALISED", "INVASIVE") \
                or (r.get("degreeOfEstablishment") or "").lower() in ("cultivated", "captive", "managed"):
            return "cultivo", None
        if CULTIVO.search(" ".join(r.get(c) or "" for c in ("locality", "habitat", "occurrenceRemarks"))):
            return "cultivo", None
        lat, lon = r["decimalLatitude"], r["decimalLongitude"]
        uf = NOME_UF.get(sem_acento(r.get("gadm")))
        dito = sem_acento(r.get("stateProvince"))
        uf_dita = NOME_UF.get(dito) or (dito.upper() if dito.upper() in UF_POR_CODIGO.values() else None)
        if not uf or (uf_dita and uf_dita != uf):
            return "estado não confere com a coordenada", None
        if usar_estados and e["estados"] and uf not in e["estados"]:
            return "estado que a Flora não dá", None
        casas = max(len(str(v).partition(".")[2].rstrip("0")) for v in (lat, lon))
        erro = max(margem, (r.get("coordinateUncertaintyInMeters") or 0) / 1000, {0: 80.0, 1: 8.0}.get(casas, 0))
        bioma, vizinho = self.malha.situar(lon, lat)
        if not bioma:
            return "fora dos biomas", None
        if vizinho < 99 and vizinho < erro or erro > 20:
            return "perto da divisa ou coordenada imprecisa", None
        municipio = self.municipios.get((uf, sem_acento(r.get("municipality"))))
        if municipio:
            biomas, centro = municipio
            if bioma not in biomas:
                return "bioma não existe no município da etiqueta", None
            if len(biomas) > 1 and centro and math.hypot((lat - centro[0]), (lon - centro[1])) * KM_GRAU < 2:
                return "centro de município com mais de um bioma", None
        return None, (bioma, uf)


def no_espinhaco(uf: str, lat: float, lon: float) -> bool:
    """Serra do Espinhaço e Chapada Diamantina (retângulo em MG e BA). Ali o polígono do IBGE diz Mata Atlântica ou
    Caatinga onde a Flora costuma dizer Cerrado, por causa dos campos rupestres: foi a maior causa de erro na calibração."""
    return uf in ("MG", "BA") and -21.2 < lat < -9.8 and -44.6 < lon < -40.3


# Cortes escolhidos na amostra de calibração: (locais distintos, fração mínima dos locais)
CORTE = (4, 0.10)
CORTE_SEM_ESTADOS = (5, 0.10)  # sem estados na Flora falta um filtro, então se pede mais
MARGEM_KM = 5.0
LIMITE_ESPINHACO = 0.8


def contar(coletas: list[dict]) -> dict[str, tuple[int, int]]:
    """{bioma: (coletas, locais distintos de ~5 km)}, do maior para o menor."""
    n, locais = Counter(c["bioma"] for c in coletas), defaultdict(set)
    for c in coletas:
        locais[c["bioma"]].add(c["sitio"])
    return {b: (n[b], len(locais[b])) for b in sorted(n, key=lambda b: -len(locais[b]))}


def decidir(coletas: list[dict], sitios: int, fracao: float, espinhaco: float = LIMITE_ESPINHACO) -> tuple[list[str], list[str]]:
    """(biomas afirmados, biomas que passaram no corte mas foram retidos por virem quase só do Espinhaço)."""
    conta = contar(coletas)
    total = sum(s for _, s in conta.values())
    sim, retidos = [], []
    for b in BIOMAS:
        if b not in conta or conta[b][1] < sitios or conta[b][1] < fracao * total:
            continue
        la = sum(c["espinhaco"] for c in coletas if c["bioma"] == b) / conta[b][0]
        (retidos if b in ("Mata Atlântica", "Caatinga") and la >= espinhaco else sim).append(b)
    return sim, retidos


def medir(casos: list[tuple[list[str], list[str]]]) -> dict:
    """casos = [(biomas da Flora, biomas do método)]."""
    por = {b: {"certos": sum(b in v and b in m for v, m in casos), "errados": sum(b not in v and b in m for v, m in casos),
               "perdidos": sum(b in v and b not in m for v, m in casos if m)} for b in BIOMAS}
    ok, mal = sum(x["certos"] for x in por.values()), sum(x["errados"] for x in por.values())
    resp = [(v, m) for v, m in casos if m]
    return {"especies": len(casos), "com_resposta": len(resp),
            "afirmacoes_certas": ok, "afirmacoes_erradas": mal, "precisao": round(ok / (ok + mal), 3) if ok + mal else None,
            "especies_sem_nenhum_erro": sum(set(m) <= set(v) for v, m in resp),
            "especies_com_lista_identica": sum(set(m) == set(v) for v, m in resp),
            "biomas_da_flora_encontrados": round(ok / sum(len(v) for v, _ in resp), 3) if resp else None,
            "por_bioma": por}


def avaliar() -> None:
    """Tabela de cortes só na calibração; a amostra de teste fica para `gerar`, com o corte já escolhido."""
    especies, metodo = carregar_especies(), Metodo()
    ids = amostras(especies)["calibracao"]
    for margem in (0.0, 5.0, 10.0):
        for uso in (True, False):
            cs = {i: metodo.coletas(especies[i], uso, margem)[0] for i in ids}
            for s in (1, 2, 3, 4, 5):
                for f in (0, 0.05, 0.1, 0.2):
                    for esp in (LIMITE_ESPINHACO, 9):
                        m = medir([(especies[i]["biomas"], decidir(cs[i], s, f, esp)[0]) for i in ids])
                        print(f"margem={margem:g} estados={uso} locais={s} fracao={f} espinhaco={esp}:", m["com_resposta"],
                              m["precisao"], m["biomas_da_flora_encontrados"], flush=True)


def validar(metodo: Metodo, especies: dict[int, dict]) -> dict:
    saida = {}
    for parte, ids in amostras(especies).items():
        for nome, uso, corte in (("com_estados", True, CORTE), ("sem_estados", False, CORTE_SEM_ESTADOS)):
            r = {i: decidir(metodo.coletas(especies[i], uso, MARGEM_KM)[0], *corte)[0] for i in ids}
            caso = lambda sel: medir([(especies[i]["biomas"], r[i]) for i in sel])  # noqa: E731
            saida.setdefault(parte, {})[nome] = {
                "todas_200": caso(ids), "so_as_150_pareadas": caso(ids[:150]),
                "erros": [f'{especies[i]["nome"]}: {", ".join(sorted(set(r[i]) - set(especies[i]["biomas"])))} '
                          f'(Flora: {", ".join(especies[i]["biomas"])})' for i in ids if set(r[i]) - set(especies[i]["biomas"])]}
    return saida


# ---- caminho 1: textos que declaram o bioma, lidos na página indicada (numeração do PDF) --------
_ALICE = "https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/"
TEXTOS = {
    "Sarcomphalus joazeiro": (
        ["Caatinga", "Mata Atlântica"], "Espécies Arbóreas Brasileiras, vol. 2 (Embrapa Florestas, 2006)",
        _ALICE + "305634/1/Especies-Arboreas-Brasileiras-vol-2red.pdf",
        "Página 322 do PDF, item Biomas, sob o nome Ziziphus joazeiro (sinônimo na Flora): lista os biomas Mata Atlântica e Caatinga."),
    "Xiquexique tuberculatus": (
        ["Caatinga"], "Plantas ornamentais da Caatinga (Embrapa Semiárido, 2013)",
        "https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/969169/1/Plantas-ornamentais-da-caatinga.pdf",
        "Página 93 do PDF, sob o nome Pilosocereus tuberculatus (sinônimo na Flora): ocorrência registrada na Caatinga, da Paraíba "
        "ao norte de Minas Gerais e sul do Piauí."),
    "Bacopa scoparioides": (
        ["Amazônia", "Caatinga", "Cerrado", "Mata Atlântica"], "Plantas para o Futuro, Região Norte (MMA, 2022)",
        "https://www.gov.br/mma/pt-br/livro-especies-nativas-da-flora-brasileira-de-valor-economico-atual-ou-potencial-2013-"
        "plantas-para-o-futuro-2013-regiao-norte.pdf",
        "Página 585 do PDF, item Habitat, sob o nome Conobea scoparioides (sinônimo na Flora): Amazônia, Caatinga, Cerrado e Mata "
        "Atlântica, citando Souza et al., 2017."),
    "Vanilla phaeantha": (
        ["Caatinga", "Cerrado", "Mata Atlântica"], "Plantas para o Futuro, Região Centro-Oeste (MMA, 2016)",
        _ALICE + "1073295/1/regiocentrooeste260720171.pdf",
        "Página 355 do PDF, sob o nome Vanilla bahiana (sinônimo na Flora): encontrada na Caatinga, no Cerrado e na Mata Atlântica."),
}

METODO = (
    "Caminho 1: textos da biblioteca que declaram o bioma da espécie, lidos na página citada. Caminho 2: registros de herbário do "
    "GBIF (PRESERVED_SPECIMEN, Brasil, com coordenada e sem problema geoespacial), pelo nome aceito e pelos sinônimos da Flora, "
    "com nome e autor conferidos. Ficam de fora: sinais de cultivo; coordenada que não bate com o estado da etiqueta ou cai em "
    "estado que a Flora não dá; bioma que não existe no município da etiqueta; coordenada com menos de 2 casas e perto da divisa, "
    "ou com incerteza acima de 20 km; pontos a menos de 5 km de outro bioma; duplicatas (mesmo coletor e número, ou mesmo lugar e data). "
    f"O bioma vem do polígono completo do IBGE (1:250.000). Um bioma é afirmado com {CORTE[0]} locais distintos (células de ~5 km) e "
    f"{CORTE[1]:.0%} dos locais da espécie; {CORTE_SEM_ESTADOS[0]} locais se a Flora não dá os estados. Mata Atlântica e Caatinga "
    "não são afirmadas quando 80% ou mais das coletas vêm da Serra do Espinhaço ou da Chapada Diamantina, onde o IBGE e a Flora "
    "discordam por causa dos campos rupestres. O corte foi escolhido na calibração e medido uma vez no teste. A lista de biomas pode "
    "estar incompleta: diz onde a espécie ocorre, não onde ela falta."
)


def url_gbif(chaves) -> str:
    return ("https://www.gbif.org/occurrence/search?country=BR&basis_of_record=PRESERVED_SPECIMEN&has_coordinate=true"
            "&has_geospatial_issue=false" + "".join(f"&taxon_key={c}" for c in chaves))


def gerar() -> None:
    especies, metodo = carregar_especies(), Metodo()
    validacao = validar(metodo, especies)
    resolvidas, sem = {}, {}
    for e in sorted((e for e in especies.values() if not e["biomas"]), key=lambda e: e["id"]):
        i = str(e["id"])
        if e["nome"] in TEXTOS:
            biomas, titulo, url, evidencia = TEXTOS[e["nome"]]
            resolvidas[i] = {"nome": e["nome"], "biomas": biomas, "fonte": {"titulo": titulo, "url": url},
                             "evidencia": evidencia, "caminho": "texto"}
            continue
        dados = json.loads((CACHE / f"{i}.json").read_text(encoding="utf-8"))
        coletas, fora = metodo.coletas(e, True, MARGEM_KM)
        corte = CORTE if e["estados"] else CORTE_SEM_ESTADOS
        sim, retidos = decidir(coletas, *corte)
        conta = contar(coletas)
        resumo = "; ".join(f"{b}: {n} coleta{'s' * (n > 1)} em {s} loca{'is' if s > 1 else 'l'}" for b, (n, s) in conta.items())
        if sim:
            texto = f"{len(coletas)} coletas de herbário aproveitadas. {resumo}."
            poucos = [b for b in conta if b not in sim and b not in retidos]
            if poucos:
                texto += f" Poucos locais para afirmar: {', '.join(poucos)}."
            if retidos:
                texto += f" Não afirmado por vir quase só do Espinhaço ou da Chapada Diamantina: {', '.join(retidos)}."
            if not e["estados"]:
                texto += " A Flora não dá os estados desta espécie, então esse filtro não foi aplicado."
            if dados["truncado"]:
                texto += f" Lidos {len(dados['registros'])} dos {dados['total']} registros."
            resolvidas[i] = {"nome": e["nome"], "biomas": sim,
                             "fonte": {"titulo": "GBIF, registros de herbário", "url": url_gbif(dados["chaves"])},
                             "evidencia": texto, "caminho": "gbif"}
        elif not dados["chaves"]:
            sem[i] = "O GBIF não reconhece o nome nem os sinônimos."
        elif not dados["registros"]:
            sem[i] = "Nenhum registro de herbário com coordenada no GBIF."
        elif not coletas:
            sem[i] = (f"Nenhum dos {len(dados['registros'])} registros passou nos filtros: "
                      + ", ".join(f"{m} ({n})" for m, n in fora.most_common()) + ".")
        elif retidos:
            sem[i] = f"Só coletas do Espinhaço ou da Chapada Diamantina, onde o IBGE e a Flora discordam. {resumo}."
        else:
            sem[i] = f"Abaixo do mínimo de {corte[0]} locais e {corte[1]:.0%}. {resumo}."
    SAIDA.write_text(json.dumps({"metodo": METODO, "gerado_em": time.strftime("%Y-%m-%d"), "validacao": validacao,
                                 "especies": resolvidas, "sem_resposta": sem}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(Counter(x["caminho"] for x in resolvidas.values()), "sem resposta:", len(sem))


if __name__ == "__main__":
    {"baixar": baixar, "avaliar": avaliar, "gerar": gerar}[sys.argv[1]]()
