"""Formato da ficha curada, registro de fontes e regras de publicação."""
from __future__ import annotations

import datetime as dt
from pathlib import Path
from typing import Generic, Literal, TypeVar

import yaml
from pydantic import BaseModel, model_validator

T = TypeVar("T")

Confianca = Literal["confirmado", "uma_fonte", "sem_dados"]
Filtro = Literal["calcada", "seguro_pets", "frutifera", "abelhas", "aves", "vaso"]


class Fonte(BaseModel):
    id: str
    titulo: str
    autor: str
    ano: int | None = None
    url: str
    licenca: str
    status: str = "ok"


class Citacao(BaseModel):
    fonte_id: str
    local: str


class Campo(BaseModel, Generic[T]):
    valor: T | None = None
    citacoes: list[Citacao] = []
    confianca: Confianca

    @model_validator(mode="after")
    def _coerente(self):
        fontes = {c.fonte_id for c in self.citacoes}
        if self.confianca == "sem_dados":
            if self.valor is not None or self.citacoes:
                raise ValueError("sem_dados exige valor nulo e nenhuma citação")
        else:
            if self.valor is None:
                raise ValueError(f"{self.confianca} exige um valor")
            if not fontes:
                raise ValueError(f"{self.confianca} exige ao menos uma citação")
            if self.confianca == "confirmado" and len(fontes) < 2:
                raise ValueError("confirmado exige ao menos 2 fontes distintas")
        return self

    @property
    def tem_valor(self) -> bool:
        return self.confianca != "sem_dados"


class Foto(BaseModel):
    url: str
    autor: str
    licenca: Literal["cc0", "cc-by", "cc-by-sa"]
    origem: str


Luz = Literal["sol_pleno", "meia_sombra", "sombra"]
Propagacao = Literal["semente", "estaquia", "alporquia", "divisao", "rebrota"]


class Ficha(BaseModel):
    especie_id: int
    nome: str
    nome_popular_principal: str
    resumo: str
    fotos: list[Foto]
    luz: Campo[list[Luz]]
    rega: Campo[Literal["pouca", "media", "muita"]]
    porte_m: Campo[float]
    crescimento: Campo[Literal["lento", "medio", "rapido"]]
    calcada: Campo[Literal["apta", "nao_recomendada"]]
    vaso_ou_chao: Campo[Literal["vaso", "chao", "ambos"]]
    solo: Campo[list[str]]
    poda: Campo[Literal["drastica", "leve", "evitar"]]
    propagacao: Campo[list[Propagacao]]
    floracao_meses: Campo[list[int]]
    frutificacao_meses: Campo[list[int]]
    frutifera: Campo[bool]
    pets: Campo[Literal["toxica", "sem_relatos"]]
    abelhas: Campo[list[str]]
    aves: Campo[list[str]]
    borboletas: Campo[list[str]]
    videos: list[str] = []
    revisado_em: dt.date
    revisao_notas: str = ""

    def campos(self) -> dict[str, Campo]:
        return {nome: v for nome in type(self).model_fields if isinstance(v := getattr(self, nome), Campo)}


def carregar_fontes(path: Path) -> dict[str, Fonte]:
    dados = yaml.safe_load(Path(path).read_text(encoding="utf-8")) or []
    fontes = [Fonte.model_validate(d) for d in dados]
    return {f.id: f for f in fontes}


def validar_ficha(ficha: Ficha, fontes: dict[str, Fonte]) -> list[str]:
    desconhecidas: list[str] = []
    for campo in ficha.campos().values():
        for c in campo.citacoes:
            if c.fonte_id not in fontes and c.fonte_id not in desconhecidas:
                desconhecidas.append(c.fonte_id)
    return [f"citação para fonte desconhecida: {f}" for f in desconhecidas]


def e_curada(ficha: Ficha) -> bool:
    return bool(ficha.fotos) and all(c.tem_valor for c in (ficha.porte_m, ficha.luz, ficha.rega))


def passa_filtro(ficha: Ficha, filtro: Filtro) -> bool:
    regras = {
        "calcada": (ficha.calcada, lambda v: v == "apta"),
        "seguro_pets": (ficha.pets, lambda v: v == "sem_relatos"),
        "frutifera": (ficha.frutifera, lambda v: v is True),
        "abelhas": (ficha.abelhas, lambda v: len(v) > 0),
        "aves": (ficha.aves, lambda v: len(v) > 0),
        "vaso": (ficha.vaso_ou_chao, lambda v: v in ("vaso", "ambos")),
    }
    campo, regra = regras[filtro]
    return campo.tem_valor and regra(campo.valor)
