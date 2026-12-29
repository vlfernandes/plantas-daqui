"""Catálogo SQLite das espécies nativas + municípios, e consultas."""
from __future__ import annotations

import hashlib
import json
import sqlite3
import unicodedata
from contextlib import closing
from pathlib import Path
from typing import Iterable, Sequence

from nativas.flora import Especie
from nativas.ibge import Municipio

SCHEMA = """
CREATE TABLE especie (
    id INTEGER PRIMARY KEY, nome TEXT, nome_cientifico TEXT, familia TEXT, grupo TEXT,
    formas_vida TEXT, estados TEXT, biomas TEXT, endemica INTEGER, nomes_populares TEXT, url_flora TEXT
);
CREATE TABLE especie_estado (especie_id INTEGER, uf TEXT);
CREATE TABLE especie_bioma (especie_id INTEGER, bioma TEXT);
CREATE TABLE nome_popular (especie_id INTEGER, nome TEXT, nome_busca TEXT);
CREATE TABLE nome_busca (especie_id INTEGER, texto TEXT, peso INTEGER, nome TEXT, variedade TEXT);
-- peso: 0 aceito, 1 ficha, 2 popular, 3 sinônimo (científico ou popular do sinônimo); variedade: o nome da
-- variedade quando o texto é só apelido dela (ex.: "caju brs 189" → "BRS 189")
CREATE TABLE municipio (geocodigo INTEGER PRIMARY KEY, nome TEXT, uf TEXT);
CREATE TABLE municipio_bioma (geocodigo INTEGER, bioma TEXT, ordem INTEGER);
CREATE TABLE meta (chave TEXT PRIMARY KEY, valor TEXT);
CREATE INDEX ix_estado ON especie_estado(uf, especie_id);
CREATE INDEX ix_bioma ON especie_bioma(bioma, especie_id);
CREATE INDEX ix_nome_popular ON nome_popular(nome_busca);
CREATE INDEX ix_nome_busca ON nome_busca(texto);
"""


def normalizar(texto: str) -> str:
    """Minúsculas, sem acentos, hífen vira espaço — para busca."""
    decomposto = unicodedata.normalize("NFKD", texto or "")
    sem_acento = "".join(c for c in decomposto if not unicodedata.combining(c))
    return " ".join(sem_acento.lower().replace("-", " ").split())



def carregar_nomes_populares(path: Path) -> dict[str, dict]:
    """curadoria/nomes-populares.json: nome científico → {populares, fonte {titulo, url}}, para espécies a que a
    Flora não dá nome popular."""
    dados = json.loads(Path(path).read_text(encoding="utf-8"))
    for nome, d in dados.items():
        if not d["populares"] or not d["fonte"]["titulo"] or not d["fonte"]["url"].startswith("https://"):
            raise ValueError(f"nome popular sem fonte: {nome}")
    return dados


def _conectar(db_path: Path) -> sqlite3.Connection:
    return sqlite3.connect(str(db_path))


def impressao_curadoria(curadoria: Path) -> str:
    """Resumo dos arquivos da curadoria que entram no catálogo (nomes, biomas, fichas e o que fica de fora)."""
    curadoria = Path(curadoria)
    h = hashlib.sha256()
    for arq in [*(curadoria / n for n in ("biomas-extra.json", "fora-do-catalogo.json", "nomes-coletados.json",
                                      "nomes-errados.json", "nomes-ofensivos.json")),
                *sorted((curadoria / "fichas").glob("*.json"))]:
        h.update(f"{arq.name}\0".encode())
        h.update(arq.read_bytes() if arq.exists() else b"")
    return h.hexdigest()


def conferir_catalogo(db_path: Path, curadoria: Path) -> None:
    """Catálogo montado antes da última mudança na curadoria publicaria biomas e nomes antigos: é erro."""
    with closing(_conectar(db_path)) as con:
        linha = con.execute("SELECT valor FROM meta WHERE chave = 'curadoria'").fetchone()
    if not linha or linha[0] != impressao_curadoria(curadoria):
        raise ValueError("o catálogo é mais velho que a curadoria: rode antes scripts/construir_catalogo.py")


def construir_catalogo(
    especies: Iterable[Especie],
    municipios: Iterable[Municipio],
    db_path: Path,
    meta: dict[str, str] | None = None,
    sinonimos: dict[int, list[str]] | None = None,
    nomes_extra: dict[int, list[str]] | None = None,
    variedades: dict[int, list[str]] | None = None,
    populares_de_sinonimos: dict[int, list[str]] | None = None,
    nomes_so_busca: dict[int, list[str]] | None = None,
) -> None:
    """Grava o catálogo. `sinonimos`, `nomes_extra` (ex.: nome popular das fichas) e `variedades` só entram
    na busca; cada variedade vira apelido com cada nome popular da espécie (ficha, Flora e Flora dos sinônimos,
    em `populares_de_sinonimos`) e sozinha. `nomes_so_busca` acham a espécie, mas não aparecem na lista de nomes
    nem se combinam com as variedades."""
    db_path = Path(db_path)
    db_path.parent.mkdir(parents=True, exist_ok=True)
    tmp = db_path.with_suffix(".tmp")
    tmp.unlink(missing_ok=True)
    with closing(_conectar(tmp)) as con, con:
        con.executescript(SCHEMA)
        for e in especies:
            con.execute(
                "INSERT INTO especie VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                (e.id, e.nome, e.nome_cientifico, e.familia, e.grupo, json.dumps(e.formas_vida),
                 json.dumps(e.estados), json.dumps(e.biomas), int(e.endemica),
                 json.dumps(e.nomes_populares, ensure_ascii=False), e.url_flora),
            )
            con.executemany("INSERT INTO especie_estado VALUES (?,?)", [(e.id, uf) for uf in e.estados])
            con.executemany("INSERT INTO especie_bioma VALUES (?,?)", [(e.id, b) for b in e.biomas])
            con.executemany(
                "INSERT INTO nome_popular VALUES (?,?,?)",
                [(e.id, n, normalizar(n)) for n in [*e.nomes_populares, *(nomes_so_busca or {}).get(e.id, [])]],
            )
            pesos: dict[str, int] = {}
            extras = list((nomes_extra or {}).get(e.id, []))
            pop_sin = list((populares_de_sinonimos or {}).get(e.id, []))
            de_variedade: dict[str, str] = {}  # texto normalizado do apelido → nome da variedade
            if (variedades or {}).get(e.id):
                from nativas.ficha import apelidos_de_variedades  # aqui para não importar em ciclo

                populares = [*extras, *e.nomes_populares, *pop_sin]
                for v in variedades[e.id]:
                    for apelido in apelidos_de_variedades(populares, [v]):
                        if normalizar(apelido) not in de_variedade:
                            de_variedade[normalizar(apelido)] = v
                            extras.append(apelido)
            exibicao: dict[str, str] = {}  # nomes das fichas e dos sinônimos como escritos (com acento)
            for n in [*extras, *pop_sin]:
                exibicao.setdefault(normalizar(n), n)
            for peso, nomes in ((3, [*(sinonimos or {}).get(e.id, []), *pop_sin]), (2, [*(nomes_so_busca or {}).get(e.id, []), *e.nomes_populares]),
                                (1, extras), (0, [e.nome])):
                pesos.update({normalizar(n): peso for n in nomes})  # o menor peso vence
            # é variedade só se o texto não for também um nome de verdade (popular, ficha, sinônimo, aceito)
            nomes_reais = {normalizar(n) for n in [*(sinonimos or {}).get(e.id, []), *pop_sin, *e.nomes_populares,
                                                  *(nomes_extra or {}).get(e.id, []), e.nome]}
            con.executemany(
                "INSERT INTO nome_busca VALUES (?,?,?,?,?)",
                [(e.id, t, p, exibicao.get(t) if p in (1, 3) else None,
                  de_variedade.get(t) if t not in nomes_reais else None) for t, p in pesos.items()],
            )
        for m in municipios:
            con.execute("INSERT INTO municipio VALUES (?,?,?)", (m.geocodigo, m.nome, m.uf))
            con.executemany(
                "INSERT INTO municipio_bioma VALUES (?,?,?)",
                [(m.geocodigo, b, i) for i, b in enumerate(m.biomas)],
            )
        con.executemany("INSERT INTO meta VALUES (?,?)", list((meta or {}).items()))
    tmp.replace(db_path)


def _especie(linha: tuple) -> Especie:
    (i, nome, cient, fam, grupo, formas, estados, biomas, endem, nomes, url) = linha
    return Especie(
        id=i, nome=nome, nome_cientifico=cient, familia=fam, grupo=grupo,
        formas_vida=tuple(json.loads(formas)), estados=tuple(json.loads(estados)),
        biomas=tuple(json.loads(biomas)), endemica=bool(endem),
        nomes_populares=tuple(json.loads(nomes)), url_flora=url,
    )


def get_especie(db_path: Path, especie_id: int) -> Especie | None:
    with closing(_conectar(db_path)) as con:
        linha = con.execute("SELECT * FROM especie WHERE id = ?", (especie_id,)).fetchone()
    return _especie(linha) if linha else None


def get_municipio(db_path: Path, geocodigo: int) -> Municipio | None:
    with closing(_conectar(db_path)) as con:
        m = con.execute("SELECT geocodigo, nome, uf FROM municipio WHERE geocodigo = ?", (geocodigo,)).fetchone()
        if not m:
            return None
        biomas = [b for (b,) in con.execute(
            "SELECT bioma FROM municipio_bioma WHERE geocodigo = ? ORDER BY ordem", (geocodigo,))]
    return Municipio(m[0], m[1], m[2], tuple(biomas))


def especies_para_municipio(
    db_path: Path, geocodigo: int, biomas_extra: Sequence[str] = ()
) -> list[Especie]:
    municipio = get_municipio(db_path, geocodigo)
    if municipio is None:
        return []
    biomas = list(dict.fromkeys([*municipio.biomas, *biomas_extra]))
    marcas = ",".join("?" * len(biomas))
    sql = f"""
        SELECT * FROM especie e WHERE e.id IN (
            SELECT eb.especie_id FROM especie_bioma eb WHERE eb.bioma IN ({marcas})
        ) AND (
            e.id IN (SELECT especie_id FROM especie_estado WHERE uf = ?)
            -- sem informação de estado na Flora: casa só pelo bioma
            OR NOT EXISTS (SELECT 1 FROM especie_estado es WHERE es.especie_id = e.id)
        ) ORDER BY e.nome
    """
    with closing(_conectar(db_path)) as con:
        return [_especie(r) for r in con.execute(sql, (*biomas, municipio.uf))]


def buscar_por_nome(db_path: Path, termo: str, limite: int = 20) -> list[Especie]:
    t = normalizar(termo)
    if not t:
        return []
    like = t.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")  # curingas viram literais
    sql = """
        SELECT e.*, MIN(CASE
            WHEN nb.texto = :exato OR nb.texto LIKE :ini ESCAPE '\\' OR nb.texto LIKE :fim ESCAPE '\\' OR nb.texto LIKE :meio ESCAPE '\\' THEN 0
            WHEN nb.texto LIKE :pre ESCAPE '\\' OR nb.texto LIKE :palavra ESCAPE '\\' THEN 1
            ELSE 2 END) AS rank,
            MIN(CASE WHEN nb.texto = :exato THEN nb.peso ELSE 9 END) AS peso_exato,
            EXISTS (SELECT 1 FROM nome_busca f WHERE f.especie_id = e.id AND f.peso = 1) AS tem_ficha
        FROM nome_busca nb JOIN especie e ON e.id = nb.especie_id
        WHERE nb.texto LIKE :sub ESCAPE '\\'
        GROUP BY e.id ORDER BY rank, peso_exato, tem_ficha DESC, e.nome LIMIT :lim
    """
    params = {"exato": t, "ini": f"{like} %", "fim": f"% {like}", "meio": f"% {like} %", "pre": f"{like}%", "palavra": f"% {like}%", "sub": f"%{like}%", "lim": limite}
    with closing(_conectar(db_path)) as con:
        return [_especie(r[:-3]) for r in con.execute(sql, params)]
