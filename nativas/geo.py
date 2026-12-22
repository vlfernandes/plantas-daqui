"""Geografia do site: centroides dos municípios (IBGE, API de malhas)."""
from __future__ import annotations

import json
from pathlib import Path
from typing import Callable

URL_CENTROIDES = "https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR/metadados?intrarregiao=municipio"

# A API de malhas não traz as duas lagoas que o IBGE lista como "municípios" do RS (aproximação manual do centro).
CENTROIDES_COMPLEMENTO = {4300001: (-32.9, -53.2),   # Lagoa Mirim
                          4300002: (-31.1, -51.1)}   # Lagoa dos Patos


def _ibge_get_json(url: str):
    import httpx

    r = httpx.get(url, timeout=120, follow_redirects=True)
    r.raise_for_status()
    return r.json()


def carregar_centroides(cache: Path, get_json: Callable[[str], list] = _ibge_get_json) -> dict[int, tuple[float, float]]:
    """{geocódigo: (lat, lon)} com 4 casas. Usa o cache se existir; senão faz uma chamada e grava o cache."""
    cache = Path(cache)
    if cache.exists():
        bruto = json.loads(cache.read_text(encoding="utf-8"))
        return {**CENTROIDES_COMPLEMENTO, **{int(g): (lat, lon) for g, (lat, lon) in bruto.items()}}
    resultado = {int(m["id"]): (round(m["centroide"]["latitude"], 4), round(m["centroide"]["longitude"], 4))
                 for m in get_json(URL_CENTROIDES) if m.get("centroide")}
    cache.parent.mkdir(parents=True, exist_ok=True)
    cache.write_text(json.dumps({str(g): list(v) for g, v in sorted(resultado.items())}) + "\n", encoding="utf-8")
    return {**CENTROIDES_COMPLEMENTO, **resultado}
