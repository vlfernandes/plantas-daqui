"""Confere no Kew as plantas que a Flora dá como só do Brasil, antes de o site dizer "só existe no Brasil".

Baixa (se faltar) a tabela do World Checklist of Vascular Plants e grava curadoria/pesquisa/endemismo.json, com todas
as endêmicas do catálogo: espécie → lugares de fora do Brasil onde o Kew a dá como nativa ([] = o Kew concorda;
null = o Kew não responde). O site só diz "só existe no Brasil" de quem tem lista vazia.
Uso: PYTHONPATH=. python scripts/conferir_endemismo.py [--forcar]     Depois de construir_catalogo.py; leva uns 20 s.
"""
import datetime as dt
import json
import re
import sqlite3
import sys
import zipfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

from nativas.flora import load_synonyms  # noqa: E402
from nativas.kew import Kew  # noqa: E402
from scripts.construir_catalogo import RAW, baixar  # noqa: E402

SAIDA = RAIZ / "curadoria" / "pesquisa" / "endemismo.json"
URL = "https://sftp.kew.org/pub/data-repositories/WCVP/wcvp_dwca.zip"


def main() -> int:
    pasta = RAW / "wcvp" / "dwca"
    pasta.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(baixar("wcvp/wcvp_dwca.zip", URL, "--forcar" in sys.argv)) as z:
        z.extractall(pasta)
    versao = re.search(r"<pubDate>\s*([\d-]+)", (pasta / "eml.xml").read_text(encoding="utf-8")).group(1)

    with sqlite3.connect(RAIZ / "data" / "catalogo.sqlite") as con:
        catalogo = con.execute("SELECT id, nome, nome_cientifico, endemica FROM especie ORDER BY nome").fetchall()
    sinonimos = load_synonyms(RAW / "flora")
    da_flora = {nome for _, nome, *_ in catalogo} | {s for nomes in sinonimos.values() for s in nomes}
    kew = Kew.ler(pasta, {nome.split()[0] for _, nome, *_ in catalogo})

    especies = {}
    for id_, nome, completo, endemica in catalogo:
        if endemica:
            outras = set() if nome in kew.por_nome else da_flora - {nome, *sinonimos.get(id_, ())}
            especies[nome] = kew.fora_do_brasil(nome, completo.removeprefix(nome), outras)
    d = {"fonte": "World Checklist of Vascular Plants (WCVP), Royal Botanic Gardens, Kew, licença CC BY 3.0", "url": URL,
         "versao": versao, "lida_em": dt.date.today().isoformat(),
         "nota": "Plantas que a Flora dá como só do Brasil. Lista vazia: o Kew concorda. Com lugares: o Kew a dá como nativa "
                 "também ali, ou a junta a uma espécie que cresce ali. null: o Kew não tem a espécie ou não diz onde cresce."}
    cabeca = ",\n".join(f" {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}" for k, v in d.items())
    corpo = ",\n".join(f"  {json.dumps(n, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)}" for n, v in especies.items())
    SAIDA.write_text(f'{{\n{cabeca},\n "especies": {{\n{corpo}\n }}\n}}\n', encoding="utf-8")
    print(f"{len(especies)} conferidas (Kew de {versao}): {sum(v == [] for v in especies.values())} só no Brasil, "
          f"{sum(bool(v) for v in especies.values())} também fora, {sum(v is None for v in especies.values())} sem resposta")
    return 0


if __name__ == "__main__":
    sys.exit(main())
