"""CEP → código IBGE do município, via ViaCEP."""
from __future__ import annotations

import re
from typing import Callable


class CepInvalido(ValueError):
    pass


class CepNaoEncontrado(LookupError):
    pass


def _viacep_get(url: str) -> dict:
    import httpx

    return httpx.get(url, timeout=10).json()


def normalizar_cep(cep: str) -> str:
    digitos = re.sub(r"\D", "", cep or "")
    if len(digitos) != 8:
        raise CepInvalido(f"CEP precisa ter 8 dígitos: {cep!r}")
    return digitos


def cep_para_geocodigo(cep: str, get_json: Callable[[str], dict] = _viacep_get) -> int:
    cep = normalizar_cep(cep)
    resp = get_json(f"https://viacep.com.br/ws/{cep}/json/")
    if resp.get("erro") in (True, "true") or not resp.get("ibge"):
        raise CepNaoEncontrado(f"CEP não encontrado: {cep}")
    return int(resp["ibge"])
