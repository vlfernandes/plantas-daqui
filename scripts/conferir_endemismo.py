"""Confere no Kew as plantas que a Flora dá como só do Brasil, antes de o site pôr o selo "só existe no Brasil".

Lê as fichas prontas, pergunta ao GBIF a distribuição de cada uma no World Checklist of Vascular Plants (Kew) e grava
curadoria/pesquisa/endemismo.json: espécie → lugares de fora do Brasil onde é nativa ([] = o Kew concorda com a Flora).
Uso: PYTHONPATH=. python scripts/conferir_endemismo.py [--tudo]     Sem --tudo, só as que faltam. Precisa de internet.
"""
import concurrent.futures as cf
import datetime as dt
import json
import sqlite3
import sys
import time
from pathlib import Path

import httpx

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from nativas.ficha import Ficha, e_curada  # noqa: E402

SAIDA = RAIZ / "curadoria" / "pesquisa" / "endemismo.json"
WCVP = "f382f0ce-323a-4091-bb9f-add557f3a9a2"
GRAFIA_DO_KEW = {"Hatiora salicornioides": "Hatiora salicornoides"}
cliente = httpx.Client(base_url="https://api.gbif.org/v1/", headers={"User-Agent": "plantasdaqui-dados/1.0"}, timeout=40)


def pedir(caminho: str, **parametros) -> dict:
    for vez in range(4):
        try:
            return cliente.get(caminho, params=parametros).raise_for_status().json()
        except httpx.HTTPError:
            if vez == 3:
                raise
            time.sleep(2 * (vez + 1))
    raise AssertionError


def fora_do_brasil(nome: str) -> list[str] | None:
    """Lugares de fora onde o Kew a dá como nativa; None se o Kew não tem a espécie."""
    nome = GRAFIA_DO_KEW.get(nome, nome)
    achados = [r for r in pedir("species/search", datasetKey=WCVP, q=nome, limit=20)["results"] if r.get("canonicalName") == nome]
    if not achados:  # escrito de outro jeito no Kew: pelo nome que o GBIF usa
        par = pedir("species/match", kingdom="Plantae", name=nome)
        chave = par.get("acceptedUsageKey") or par.get("usageKey")
        if not chave or par.get("matchType") == "NONE":
            return None
        achados = pedir(f"species/{chave}/related", datasetKey=WCVP, limit=20)["results"]
    aceitos = [r["key"] for r in achados if r.get("taxonomicStatus") == "ACCEPTED"]
    chaves = aceitos or sorted({r["acceptedKey"] for r in achados if r.get("acceptedKey")})
    lugares = [x for k in chaves for x in pedir(f"species/{k}/distributions", limit=200)["results"]]
    if not lugares:
        return None
    return sorted({x["locality"] for x in lugares
                   if x.get("locality") and "Brazil" not in x["locality"] and x.get("establishmentMeans") in (None, "NATIVE")})


def main() -> int:
    d = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {"especies": {}}
    with sqlite3.connect(RAIZ / "data" / "catalogo.sqlite") as con:
        endemicas = {i for (i,) in con.execute("SELECT id FROM especie WHERE endemica")}
    fichas = [Ficha.model_validate_json(p.read_text(encoding="utf-8")) for p in (RAIZ / "curadoria" / "fichas").glob("*.json")]
    nomes = sorted(f.nome for f in fichas if f.especie_id in endemicas and e_curada(f)
                   and ("--tudo" in sys.argv or f.nome not in d["especies"]))
    with cf.ThreadPoolExecutor(4) as ex:
        novas = dict(zip(nomes, ex.map(fora_do_brasil, nomes)))
    for nome, lugares in novas.items():
        if lugares is None:
            print("o Kew não tem:", nome)
        d["especies"][nome] = lugares
    d = {"fonte": "World Checklist of Vascular Plants, Royal Botanic Gardens, Kew, pelo GBIF",
         "url": f"https://www.gbif.org/dataset/{WCVP}", "lida_em": dt.date.today().isoformat(),
         "nota": "Plantas que a Flora dá como só do Brasil. Lista vazia: o Kew concorda. Com lugares: o Kew a dá como nativa "
                 "também ali, e o site não põe o selo. null: o Kew não tem a espécie, e o selo também não entra.",
         "especies": dict(sorted(d["especies"].items()))}
    SAIDA.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(len(novas), "conferidas;", sum(1 for v in d["especies"].values() if v != []), "de", len(d["especies"]), "sem o selo")
    return 0


if __name__ == "__main__":
    sys.exit(main())
