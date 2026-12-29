"""Fichas curadas e fontes → JSON do site (contrato em site/src/lib/tipos.ts)."""
from __future__ import annotations

import csv
import json
import re
import sqlite3
from contextlib import closing
from pathlib import Path
from typing import Callable

from nativas.catalogo import normalizar
from nativas.ficha import (LARGURA_GRANDE_M, LARGURA_MEDIO_M, LARGURA_MIN_CALCADA_M, Ficha, Fonte,
                           carregar_fontes, e_curada, passa_calcada, passa_filtro)
from nativas.nomes import fontes_da_especie


def calcada_exportada(ficha: Ficha) -> tuple[bool, float | None]:
    """(passa com fio na menor largura, menor largura sem fio que passa). Usa `passa_calcada`."""
    fio_ok = passa_calcada(ficha, tem_fio=True, largura_m=LARGURA_MIN_CALCADA_M)
    largura_min = next((w for w in (LARGURA_MIN_CALCADA_M, LARGURA_MEDIO_M, LARGURA_GRANDE_M)
                        if passa_calcada(ficha, tem_fio=False, largura_m=w)), None)
    return fio_ok, largura_min


def valor_fauna(ficha: Ficha) -> int:
    """Abelhas +2, aves +2, borboletas +1, frutífera +1."""
    return (2 * passa_filtro(ficha, "abelhas") + 2 * passa_filtro(ficha, "aves")
            + (ficha.borboletas.tem_valor and len(ficha.borboletas.valor) > 0)
            + passa_filtro(ficha, "frutifera"))


# Categorias da portaria que são "ameaçada de extinção" (extinta, quase ameaçada etc. não são)
CATEGORIAS_AMEACADA = frozenset({"VU", "EN", "CR"})

# A Flora diz que só existem no Brasil, mas o Kew as dá também fora dele, ou não as tem: ficam sem o selo.
# Quem preenche é scripts/conferir_endemismo.py.
_ENDEMISMO = Path(__file__).resolve().parent.parent / "curadoria" / "pesquisa" / "endemismo.json"
ENDEMISMO_CONTESTADO = frozenset(
    nome for nome, fora in json.loads(_ENDEMISMO.read_text(encoding="utf-8"))["especies"].items() if fora != [])


def tem_espinhos(ficha: Ficha) -> bool:
    """Só com alerta de espinhos (sempre citado). False é "não sabemos", nunca "não tem espinhos"."""
    return ficha.alertas.tem_valor and any(a.tipo == "espinhos" for a in ficha.alertas.valor)


def cuidado(ficha: Ficha) -> list[str]:
    """A quem a planta faz mal, pelos alertas citados e pelo campo de pets. Vazio é "não sabemos"."""
    para = {x for a in (ficha.alertas.valor or []) for x in a.para}
    if ficha.pets.tem_valor and ficha.pets.valor == "toxica":
        para.add("pets")
    return [x for x in ("pessoas", "pets") if x in para]


# Gêneros da família dos beija-flores (Trochilidae) citados nas fichas
BEIJA_FLORES = frozenset("""
    Amazilia Anthracothorax Chlorostilbon Chionomesa Chrysolampis Clytolaema Colibri Eupetomena Florisuga Glaucis
    Heliomaster Hylocharis Leucochloris Melanotrochilus Phaethornis Ramphodon Stephanoxis Thalurania Topaza Trochilidae
""".split())


def e_beija_flor(ave: str) -> bool:
    return ave.split()[0] in BEIJA_FLORES or ave.lower().startswith("beija-flor")


def indice_fontes(fontes: dict[str, Fonte]) -> tuple[list[dict], dict[str, int]]:
    """Lista de fontes (ordenada por id) e o índice de cada id nela."""
    ordenadas = [fontes[i] for i in sorted(fontes)]
    lista = [{"id": f.id, "titulo": f.titulo, "autor": f.autor, "ano": f.ano, "url": f.url, "licenca": f.licenca,
              "lida": f"{f.lida_em:%Y-%m}" if f.lida_em else None}
             for f in ordenadas]
    return lista, {f.id: n for n, f in enumerate(ordenadas)}


def resumo_planta(ficha: Ficha, especie, slug: str, fontes_idx: dict[str, int],
                  ameacadas: dict[str, str] | None = None) -> dict:
    """`ameacadas`: nome científico → categoria da portaria; é ela que decide o selo, não o alerta da ficha."""
    categoria = (ameacadas or {}).get(ficha.nome)
    fio_ok, largura_min = calcada_exportada(ficha)
    fotos = [f.model_dump() for f in ficha.fotos]
    beija_flor = [e_beija_flor(a) for a in ficha.aves.valor or []]
    return {
        "id": ficha.especie_id, "slug": slug, "popular": ficha.nome_popular_principal,
        "cientifico": ficha.nome, "tipo": ficha.tipo, "foto": fotos[0] if fotos else None,
        "estados": list(especie.estados), "biomas": list(especie.biomas),
        "luz": list(ficha.luz.valor) if ficha.luz.tem_valor else None,
        "porte_m": ficha.porte_m.valor if ficha.porte_m.tem_valor else None,
        "vaso_ou_chao": ficha.vaso_ou_chao.valor if ficha.vaso_ou_chao.tem_valor else None,
        "frutifera": ficha.frutifera.valor if ficha.frutifera.tem_valor else None,
        "abelhas": passa_filtro(ficha, "abelhas"), "aves": passa_filtro(ficha, "aves"),
        "beija_flor": any(beija_flor), "outras_aves": not all(beija_flor),
        "borboletas": bool(ficha.borboletas.tem_valor and len(ficha.borboletas.valor) > 0),
        "pets_sem_relatos": passa_filtro(ficha, "pets_sem_relatos"),
        "cuidado": cuidado(ficha),
        "flor": list(ficha.floracao_meses.valor) if ficha.floracao_meses.tem_valor else None,
        "calcada_fio_ok": fio_ok, "calcada_largura_min": largura_min,
        "fauna": valor_fauna(ficha),
        "ameacada": categoria if categoria in CATEGORIAS_AMEACADA else None,
        "endemica": especie.endemica and ficha.nome not in ENDEMISMO_CONTESTADO, "espinhos": tem_espinhos(ficha),
        "cresce_rapido": ficha.crescimento.tem_valor and ficha.crescimento.valor == "rapido",
    }


def _citacoes(citacoes, fontes_idx: dict[str, int], slug: str) -> list[dict]:
    cits = []
    for c in citacoes:
        if c.fonte_id not in fontes_idx:
            raise ValueError(f"ficha {slug}: citação para fonte desconhecida: {c.fonte_id}")
        cits.append({"fonte": fontes_idx[c.fonte_id], "local": c.local})
    return cits


def _campo(campo, fontes_idx: dict[str, int], slug: str) -> dict:
    d = campo.model_dump(mode="json")
    return {"valor": d["valor"], "confianca": d["confianca"], "citacoes": _citacoes(campo.citacoes, fontes_idx, slug)}


def _sem_repetir(nomes: list[str], principal: str) -> list[str]:
    """Um nome só por grafia: "jeriva" e "jerivá" são o mesmo, e vale a do nome principal ou a primeira."""
    vistos = {normalizar(principal): principal}
    return list(dict.fromkeys(vistos.setdefault(normalizar(n), n) for n in nomes))


def planta_completa(ficha: Ficha, especie, slug: str, fontes_idx: dict[str, int],
                    ameacadas: dict[str, str] | None = None) -> dict:
    campos = {n: _campo(c, fontes_idx, slug) for n, c in ficha.campos().items() if n != "alertas"}
    alertas = _campo(ficha.alertas, fontes_idx, slug)
    for a in alertas["valor"] or []:  # `para` só aparece quando diz a quem a planta faz mal
        if not a["para"]:
            del a["para"]
    extras = {}
    if ficha.variedades:  # só existe na planta quando a ficha tem variedades
        extras["variedades"] = [{"nome": v.nome, "nota": v.nota, "citacoes": _citacoes(v.citacoes, fontes_idx, slug)}
                                for v in ficha.variedades]
    outros = [n for n in ficha.nomes_populares or []
              if normalizar(n.nome) not in {normalizar(x) for x in especie.nomes_populares}]
    if outros:  # de onde vêm os nomes que a Flora não dá
        extras["nomes_citacoes"] = [{"nome": n.nome, "citacoes": _citacoes(n.citacoes, fontes_idx, slug)} for n in outros]
    return {
        **resumo_planta(ficha, especie, slug, fontes_idx, ameacadas),
        "nomes": _sem_repetir([*especie.nomes_populares, *(n.nome for n in outros)], ficha.nome_popular_principal),
        "resumo": ficha.resumo,
        "fotos": [f.model_dump() for f in ficha.fotos],
        "campos": campos, "alertas": alertas, **extras,
    }


def _escrever(path: Path, dados, compacto: bool = False) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    texto = (json.dumps(dados, ensure_ascii=False, separators=(",", ":")) if compacto
             else json.dumps(dados, ensure_ascii=False, indent=1))
    path.write_text(texto + "\n", encoding="utf-8")


def exportar(fichas_dir: Path, fontes_path: Path, saida: Path, obter_especie: Callable[[int], object],
             ameacadas: dict[str, str] | None = None) -> int:
    """Grava curadas.json, plantas/<slug>.json e fontes.json em `saida`. Devolve o nº de curadas."""
    registro = carregar_fontes(fontes_path)
    curadas: list[tuple[str, Ficha, object]] = []
    for arq in sorted(Path(fichas_dir).glob("*.json")):
        ficha = Ficha.model_validate_json(arq.read_text(encoding="utf-8"))
        if not e_curada(ficha):
            continue
        especie = obter_especie(ficha.especie_id)
        if especie is None:
            raise ValueError(f"ficha {arq.stem}: especie_id {ficha.especie_id} não existe no catálogo")
        for c in ficha.citacoes():
            if c.fonte_id not in registro:
                raise ValueError(f"ficha {arq.stem}: citação para fonte desconhecida: {c.fonte_id}")
        curadas.append((arq.stem, ficha, especie))

    citadas = {c.fonte_id for _, f, _ in curadas for c in f.citacoes()}
    lista, idx = indice_fontes({i: registro[i] for i in citadas})

    saida = Path(saida)
    if (saida / "plantas").exists():
        for velho in (saida / "plantas").glob("*.json"):
            velho.unlink()
    resumos = []
    for slug, ficha, especie in curadas:
        resumos.append(resumo_planta(ficha, especie, slug, idx, ameacadas))
        _escrever(saida / "plantas" / f"{slug}.json", planta_completa(ficha, especie, slug, idx, ameacadas))
    resumos.sort(key=lambda r: (-r["fauna"], r["popular"].casefold(), r["slug"]))
    _escrever(saida / "curadas.json", resumos)
    _escrever(saida / "fontes.json", lista)
    return len(resumos)


# ---- fontes das regras do site (página Sobre) ----

# Fontes que a página Sobre cita nas regras (curada, pets, calçada). Muitas não são citadas por
# nenhuma ficha e por isso não entram em fontes.json; vão num arquivo à parte para não mudar os
# índices de fontes.json. Calçada: os manuais de curadoria/pesquisa/calcada.md.
FONTES_REGRAS = (
    "flora-brasil", "inaturalist",
    "aspca-plantas", "msd-vet-plantas",
    "sp-arborizacao", "rio-fpj-norma-plantio", "rio-fpj-norma-plantio-anexos", "bh-dn-comam-69-2010",
    "curitiba-pmau-2026", "cemig-arborizacao-2022", "cemig-arborizacao-2011", "pr-manual-pmau",
    "cpfl-guia-arborizacao", "neoenergia-guia-arborizacao",
    "rio-cartilha-arborizacao", "poa-autorizacao-plantio-calcada",  # página Árvore na calçada
)


def fontes_regras(registro: dict[str, Fonte], ids) -> list[dict]:
    """As fontes `ids` resolvidas no registro, ordenadas por id (sem repetir)."""
    faltam = [i for i in ids if i not in registro]
    if faltam:
        raise ValueError(f"fontes das regras fora do registro: {', '.join(faltam)}")
    return indice_fontes({i: registro[i] for i in ids})[0]


def exportar_fontes_regras(fontes_path: Path, saida: Path, ids=FONTES_REGRAS) -> int:
    """Grava fontes-regras.json em `saida`. Devolve o nº de fontes."""
    lista = fontes_regras(carregar_fontes(fontes_path), ids)
    _escrever(Path(saida) / "fontes-regras.json", lista)
    return len(lista)


# ---- página "Troque esta por uma nativa" ----

PAPEIS_TROCA = frozenset({"arvore_calcada", "arvore_jardim", "cerca_viva", "arbusto_florido", "trepadeira", "forracao",
                          "gramado", "folhagem_sombra", "vaso_interno", "palmeira"})


def trocas_exportadas(trocas: list[dict], registro: dict[str, Fonte], slugs: set[str]) -> dict:
    """{trocas, fontes}: citações por índice em `fontes`. Troca sem fonte ou nativa sem ficha publicada é erro."""
    def ids(cits, onde):
        if not cits:
            raise ValueError(f"trocas: {onde} sem fonte")
        faltam = [c["fonte_id"] for c in cits if c["fonte_id"] not in registro]
        if faltam:
            raise ValueError(f"trocas: {onde}: fontes fora do registro: {', '.join(faltam)}")
        return cits

    usadas: set[str] = set()
    for t in trocas:
        for campo in ("origem_citacoes", "papel_citacoes"):
            usadas.update(c["fonte_id"] for c in ids(t[campo], f"{t['id']} {campo}"))
        if t["por_que"]:
            usadas.update(c["fonte_id"] for c in ids(t["por_que"]["citacoes"], f"{t['id']} por_que"))
        if not t["nativas"]:
            raise ValueError(f"trocas: {t['id']} sem nativa")
        for n in t["nativas"]:
            if n["slug"] not in slugs:
                raise ValueError(f"trocas: {t['id']}: {n['slug']} não tem ficha publicada")
            if n["tipo"] not in ("fonte", "papel"):
                raise ValueError(f"trocas: {t['id']}: tipo {n['tipo']}")
            usadas.update(c["fonte_id"] for c in ids(n["citacoes"], f"{t['id']} {n['slug']}"))
    lista, indice = indice_fontes({i: registro[i] for i in usadas})

    def cit(cits):
        return [{"fonte": indice[c["fonte_id"]], "local": c["local"]} for c in cits]

    saida = []
    for t in trocas:
        papeis = [t["papel"]] if isinstance(t["papel"], str) else list(t["papel"])
        if not papeis or not set(papeis) <= PAPEIS_TROCA:
            raise ValueError(f"trocas: {t['id']}: papel {papeis}")
        saida.append({
            "id": t["id"], "nome": t["nome"], "outros_nomes": t["outros_nomes"], "cientifico": t["cientifico"],
            "origem": {"texto": t["origem"], "citacoes": cit(t["origem_citacoes"])},
            "papel": {"valor": papeis, "citacoes": cit(t["papel_citacoes"])},
            "por_que": t["por_que"] and {"texto": t["por_que"]["texto"], "citacoes": cit(t["por_que"]["citacoes"])},
            "nativas": [{"slug": n["slug"], "tipo": n["tipo"], "texto": n["texto"], "citacoes": cit(n["citacoes"])}
                        # quem tem fonte falando da troca vem primeiro
                        for n in sorted(t["nativas"], key=lambda n: n["tipo"] != "fonte")],
        })
    saida.sort(key=lambda t: normalizar(t["nome"]))
    return {"trocas": saida, "fontes": lista}


def exportar_trocas(curadoria: Path, saida: Path) -> int:
    """curadoria/trocas/ → trocas.json. Precisa de curadas.json já exportado em `saida`."""
    curadoria, saida = Path(curadoria), Path(saida)
    registro = {**carregar_fontes(curadoria / "fontes.yaml"), **carregar_fontes(curadoria / "trocas" / "fontes.yaml")}
    slugs = {c["slug"] for c in json.loads((saida / "curadas.json").read_text(encoding="utf-8"))}
    trocas = json.loads((curadoria / "trocas" / "trocas.json").read_text(encoding="utf-8"))
    r = trocas_exportadas(trocas, registro, slugs)
    _escrever(saida / "trocas.json", r)
    return len(r["trocas"])


# ---- catálogo completo, municípios e busca ----

def slug_cientifico(nome: str, usados: set[str], especie_id: int | None = None) -> str:
    """'Eugenia uniflora' → 'eugenia-uniflora'; em colisão acrescenta '-<id>'. Registra em `usados`."""
    base = re.sub(r"[^a-z0-9]+", "-", normalizar(nome)).strip("-") or "especie"
    slug = base
    if slug in usados:
        slug = f"{base}-{especie_id}" if especie_id is not None else base
        n = 2
        while slug in usados:  # colisão residual (mesmo id repetido ou sem id)
            slug = f"{base}-{especie_id}-{n}" if especie_id is not None else f"{base}-{n}"
            n += 1
    usados.add(slug)
    return slug


def carregar_ameacadas(csv_path: Path) -> dict[str, str]:
    """{nome científico sem autor: categoria} de curadoria/pesquisa/ameacadas.csv."""
    with Path(csv_path).open(encoding="utf-8", newline="") as f:
        return {l["nome_cientifico"].strip(): l["categoria"].strip() for l in csv.DictReader(f)}


def especies_catalogo(db: Path, curadas_por_id: dict[int, str], ameacadas: dict[str, str],
                      fotos: dict | None = None, coletados: dict | None = None) -> list[dict]:
    """EspecieCatalogo de todas as espécies do catálogo, ordenadas por id."""
    fotos = {str(k): v for k, v in (fotos or {}).items()}
    with closing(sqlite3.connect(str(db))) as con:
        linhas = con.execute("SELECT id, nome, familia, biomas, estados, endemica, nomes_populares, url_flora "
                             "FROM especie ORDER BY id").fetchall()
    usados: set[str] = set()
    resultado = []
    for i, nome, familia, biomas, estados, endemica, populares, url in linhas:
        resultado.append({
            "id": i, "slug": slug_cientifico(nome, usados, i), "cientifico": nome, "familia": familia,
            "populares": json.loads(populares), "biomas": json.loads(biomas), "estados": json.loads(estados),
            "endemica": bool(endemica), "ameacada": ameacadas.get(nome), "url_flora": url,
            "curada": curadas_por_id.get(i), "foto": fotos.get(str(i)),
        })
        if coletados and (fontes := fontes_da_especie(coletados, i)):
            resultado[-1]["fontes_nomes"] = fontes
    return resultado


# O IBGE lista estas duas lagoas na tabela de municípios, mas são áreas de água sem centroide na API de malhas.
AREAS_NAO_MUNICIPAIS = {4300001: "Lagoa Mirim", 4300002: "Lagoa dos Patos"}


def registrar_enderecos(saida: Path, atuais: dict[str, str]) -> int:
    """Junta as fichas de agora a enderecos-fichas.json: {slug da ficha: slug da espécie}. O arquivo nunca
    perde entrada: ficha que sai do site continua levando à página da espécie. Devolve quantas estão fora."""
    path = Path(saida) / "enderecos-fichas.json"
    antigos = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    todos = dict(sorted({**antigos, **atuais}.items()))
    path.write_text(json.dumps(todos, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return len(todos.keys() - atuais.keys())


def municipios_exportados(db: Path, centroides: dict[int, tuple[float, float]]) -> list[dict]:
    """Municipio (g, n, uf, b, lat, lon) por geocódigo; biomas na ordem de `municipio_bioma.ordem`."""
    with closing(sqlite3.connect(str(db))) as con:
        muns = [m for m in con.execute("SELECT geocodigo, nome, uf FROM municipio ORDER BY geocodigo")
                if m[0] not in AREAS_NAO_MUNICIPAIS]
        biomas: dict[int, list[str]] = {}
        for g, b in con.execute("SELECT geocodigo, bioma FROM municipio_bioma ORDER BY geocodigo, ordem"):
            biomas.setdefault(g, []).append(b)
    faltam = [g for g, _, _ in muns if g not in centroides]
    if faltam:
        raise ValueError(f"{len(faltam)} municípios sem centroide: {', '.join(map(str, faltam[:20]))}"
                         + (" ..." if len(faltam) > 20 else ""))
    return [{"g": g, "n": n, "uf": uf, "b": biomas.get(g, []), "lat": centroides[g][0], "lon": centroides[g][1]}
            for g, n, uf in muns]


def entradas_busca(db: Path, catalogo: list[dict], populares_curadas: dict[int, str] | None = None) -> list[dict]:
    """EntradaBusca a partir de `nome_busca` (aceito, ficha, popular, sinônimo, nessa ordem de peso).
    `p` é o nome popular da ficha para as curadas (`populares_curadas`, id → popular), senão o 1º da Flora.
    `v` (só em apelido de variedade) é o nome da variedade, para a linha dizer de onde veio o resultado."""
    populares_curadas = populares_curadas or {}
    por_id = {e["id"]: e for e in catalogo}
    with closing(sqlite3.connect(str(db))) as con:
        try:
            linhas = con.execute("SELECT especie_id, texto, nome, variedade FROM nome_busca ORDER BY peso, especie_id, texto").fetchall()
        except sqlite3.OperationalError as erro:
            raise RuntimeError("o catálogo é de uma versão antiga (sem nome_busca.nome/variedade); "
                               "reconstrua com scripts/construir_catalogo.py") from erro
        fonte = {(i, nb): nome for i, nome, nb in con.execute(
            "SELECT especie_id, nome, nome_busca FROM nome_popular ORDER BY rowid DESC")}  # o primeiro da lista vence
    entradas = []
    for i, texto, exibicao, variedade in linhas:
        e = por_id[i]
        popular = (populares_curadas.get(i) if e["curada"] is not None else None) \
            or (e["populares"][0] if e["populares"] else "")
        entrada = {"t": texto, "id": i, "s": e["curada"] or e["slug"], "c": int(e["curada"] is not None),
                   "p": popular, "ci": e["cientifico"]}
        # `n`: o nome como está na fonte (acentos, hífens), para mostrar ao leitor; só quando difere de `t`.
        n = (exibicao or fonte.get((i, texto), "")).strip().lower()
        if n and n != texto:
            entrada["n"] = n
        if variedade:
            entrada["v"] = variedade
        entradas.append(entrada)
    return entradas


def chave_prefixo(texto: str, tamanho: int = 2) -> str:
    """Nome do bloco de busca: os primeiros caracteres, com tudo fora de a-z0-9 trocado por '_'."""
    return re.sub(r"[^a-z0-9]", "_", texto[:tamanho])


def blocos_busca(entradas: list[dict], tamanho_prefixo: int = 2) -> dict[str, list[dict]]:
    """Agrupa por prefixo do texto normalizado; curadas primeiro em cada bloco (ordem estável)."""
    blocos: dict[str, list[dict]] = {}
    for e in entradas:
        blocos.setdefault(chave_prefixo(e["t"], tamanho_prefixo), []).append(e)
    return {k: sorted(v, key=lambda e: -e["c"]) for k, v in sorted(blocos.items())}


def exportar_catalogo(db: Path, curadas_por_id: dict[int, str], ameacadas: dict[str, str],
                      centroides: dict[int, tuple[float, float]], saida: Path, fotos: dict | None = None,
                      tamanho_bloco: int = 1000, tamanho_prefixo: int = 2,
                      populares_curadas: dict[int, str] | None = None,
                      coletados: dict | None = None) -> tuple[int, int]:
    """Grava catalogo/<n>.json, catalogo/indice.json, municipios.json e busca/<prefixo>.json.
    Devolve (nº de espécies, nº de municípios)."""
    saida = Path(saida)
    catalogo = especies_catalogo(db, curadas_por_id, ameacadas, fotos, coletados)
    municipios = municipios_exportados(db, centroides)
    entradas = entradas_busca(db, catalogo, populares_curadas)
    for pasta in ("catalogo", "busca"):
        for velho in (saida / pasta).glob("*.json"):
            velho.unlink()
    indice = {}
    for n, ini in enumerate(range(0, len(catalogo), tamanho_bloco)):
        bloco = catalogo[ini:ini + tamanho_bloco]
        _escrever(saida / "catalogo" / f"{n}.json", bloco, compacto=True)
        indice.update({e["slug"]: n for e in bloco})
    _escrever(saida / "catalogo" / "indice.json", indice, compacto=True)
    _escrever(saida / "municipios.json", municipios, compacto=True)
    for chave, bloco in blocos_busca(entradas, tamanho_prefixo).items():
        _escrever(saida / "busca" / f"{chave}.json", bloco, compacto=True)
    return len(catalogo), len(municipios)
