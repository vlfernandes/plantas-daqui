"""O nome que a ficha atribui à Flora tem de estar na Flora."""
import json
from pathlib import Path

from nativas.catalogo import normalizar

RAIZ = Path(__file__).resolve().parent.parent


def test_nome_colhido_em_outra_lista_nao_cita_a_flora():
    coletados = json.loads((RAIZ / "curadoria" / "nomes-coletados.json").read_text(encoding="utf-8"))["especies"]
    errados = []
    for arq in sorted((RAIZ / "curadoria" / "fichas").glob("*.json")):
        ficha = json.loads(arq.read_text(encoding="utf-8"))
        de_fora = {normalizar(n) for n, f in coletados.get(str(ficha["especie_id"]), {}).items() if f != "flora"}
        for x in ficha.get("nomes_populares") or []:
            if normalizar(x["nome"]) in de_fora and any(c["fonte_id"] == "flora-brasil" for c in x["citacoes"]):
                errados.append(f"{arq.stem}: {x['nome']}")
    assert not errados, f"a Flora não traz estes nomes (veja a fonte em nomes-coletados.json): {errados[:10]}"
