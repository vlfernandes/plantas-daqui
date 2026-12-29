"""Formato da ficha curada, registro de fontes e regras de publicação."""
from __future__ import annotations

import datetime as dt
from pathlib import Path
from typing import Annotated, Generic, Literal, TypeVar
from urllib.parse import urlparse

import yaml
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from nativas.catalogo import normalizar

T = TypeVar("T")

Confianca = Literal["confirmado", "uma_fonte", "sem_dados"]
Filtro = Literal["pets_sem_relatos", "frutifera", "abelhas", "aves", "vaso"]
Tipo = Literal["arvore", "arbusto", "palmeira", "trepadeira", "cacto_suculenta", "erva"]

# Calçada (decisão de 20/12/2026, faixas confirmadas em curadoria/pesquisa/calcada.md):
# porte pequeno ≤ 5 m e médio ≤ 10 m (DN COMAM 69/2010 BH, art. 2º; Portaria FPJ 003/2025 Rio, art. 14);
# calçada < 1,90 m não recebe árvore (SP, Rio); com fio ou calçada < 3 m → só pequeno;
# sem fio: ≥ 3 m → até médio, ≥ 5 m → grande (Curitiba PMAU 2026, Tab. 31; o critério mais cauteloso).
PORTE_PEQUENO_M = 5.0
PORTE_MEDIO_M = 10.0
LARGURA_MIN_CALCADA_M = 1.90
LARGURA_MEDIO_M = 3.0
LARGURA_GRANDE_M = 5.0

# Campos exigidos para "curada", além de ≥1 foto, por tipo de planta (REGRAS.md, 10).
OBRIGATORIOS_POR_TIPO: dict[str, tuple[str, ...]] = {
    "arvore": ("luz", "porte_m"),
    "arbusto": ("luz", "porte_m"),
    "palmeira": ("luz", "porte_m"),
    "trepadeira": ("luz", "suporte"),
    "cacto_suculenta": ("luz",),
    "erva": ("luz",),
}


class Fonte(BaseModel):
    id: str
    titulo: str
    autor: str
    ano: int | None = None
    url: str
    licenca: str
    status: str = "ok"
    lida_em: dt.date | None = None  # dia em que a fonte foi aberta e lida pela última vez (REGRAS.md, 1)
    lida_aprox: bool = False  # data tirada do histórico do projeto, não anotada na hora


# Compilação, clube de colecionador, imprensa e empresa: último recurso (REGRAS.md, 1)
SITES_FRACOS = (
    "theferns.info", "monaconatureencyclopedia.com", "plantpono.org", "hear.org",
    "gardenology.org", "chestofbooks.com", "southcoastorchidsociety.com", "begonias.org", "aos.org", "pacsoa.org.au",
    "pacificbulbsociety.org", "palmbeachpalmcycadsociety.com", "miamiblue.org", "nativeplantproject.com",
    "flawildflowers.org", "gesneriads.info", "lanacion.com.ar", "oeco.org.br",
    "mongabay.com", "revistapesquisa.fapesp.br", "uninter.com", "fondazioneslowfood.com", "artsandculture.google.com",
    "slideshare.net", "petpoisonhelpline.com", "csbe.org", "waterwisegardenplanner.org",
)


def e_fonte_fraca(f: Fonte) -> bool:
    site = urlparse(f.url).netloc.removeprefix("www.")
    return any(site == s or site.endswith("." + s) for s in SITES_FRACOS)


class Citacao(BaseModel):
    model_config = ConfigDict(extra="forbid")

    fonte_id: str
    local: str


class Campo(BaseModel, Generic[T]):
    model_config = ConfigDict(extra="forbid")

    valor: T | None = None
    citacoes: list[Citacao] = []
    confianca: Confianca
    procurado_em: dt.date | None = None  # dia em que se procurou este dado e não se achou (REGRAS.md, 2)

    @model_validator(mode="after")
    def _coerente(self):
        fontes = {c.fonte_id for c in self.citacoes}
        if self.procurado_em and self.confianca != "sem_dados":
            raise ValueError("procurado_em só vale em campo sem_dados")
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


class Variedade(BaseModel):
    """Variedade ou cultivar conhecida da espécie (ex.: jabuticaba sabará). Sempre com fonte."""
    model_config = ConfigDict(extra="forbid")

    nome: str
    nota: str | None = None
    citacoes: list[Citacao] = Field(min_length=1)

    @field_validator("nome")
    @classmethod
    def _nome_nao_vazio(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("variedade sem nome")
        return v


class NomePopular(BaseModel):
    """Outro nome popular da espécie no Brasil. Sempre com fonte."""
    model_config = ConfigDict(extra="forbid")

    nome: str = Field(min_length=2)
    citacoes: list[Citacao] = Field(min_length=1)


# Só se pergunta isto destes tipos; em outro tipo, o campo vazio não é lacuna.
LENHOSAS = ("arvore", "arbusto", "palmeira")
SO_DO_TIPO = {"suporte": ("trepadeira",), "calcada": LENHOSAS, "sob_fiacao": LENHOSAS, "raiz": LENHOSAS}
# Complementos: enriquecem a ficha quando a fonte traz, mas a falta deles não é lacuna.
COMPLEMENTOS = ("rega_quando", "raiz_texto", "raiz_tipo", "alertas")

MAX_FOTOS = 10  # por ficha: a primeira é a principal


class Foto(BaseModel):
    url: str
    autor: str
    licenca: Literal["cc0", "cc-by", "cc-by-sa"]
    origem: str


Luz = Literal["sol_pleno", "meia_sombra", "sombra"]
Mes = Annotated[int, Field(ge=1, le=12)]
Porte = Annotated[float, Field(gt=0, le=80)]


class Alerta(BaseModel):
    model_config = ConfigDict(extra="forbid")

    tipo: Literal["invasora_fora_da_area", "invasora_no_brasil", "ameacada", "alergia", "espinhos", "frutos_sujam", "raiz_agressiva", "outro"]
    texto: str
    # a quem o alerta diz que a planta faz mal; remedio: só a quem a toma como remédio (fica na ficha, sem selo na lista)
    para: list[Literal["pessoas", "pets", "remedio"]] = []

Propagacao = Literal["semente", "estaquia", "alporquia", "divisao", "rebrota"]


class Ficha(BaseModel):
    model_config = ConfigDict(extra="forbid")

    especie_id: int
    nome: str
    nome_popular_principal: str
    tipo: Tipo
    resumo: str
    fotos: list[Foto]
    luz: Campo[list[Luz]]
    rega: Campo[Literal["pouca", "media", "muita"]]
    rega_quando: Campo[str] = Campo(confianca="sem_dados")  # sinal ou frequência que a fonte dá, em uma frase
    porte_m: Campo[Porte]
    suporte: Campo[bool] = Campo(confianca="sem_dados")  # trepadeira precisa de apoio (cerca, pérgola)
    crescimento: Campo[Literal["lento", "medio", "rapido"]]
    calcada: Campo[Literal["apta", "nao_recomendada"]]
    sob_fiacao: Campo[bool] = Campo(confianca="sem_dados")  # fonte diz se pode ficar sob rede elétrica
    # raiz perto de calçada, muro e cano (regras em REGRAS.md, 5); raiz_texto: o que a fonte descreve
    raiz: Campo[Literal["agressiva", "precisa_de_espaco", "comportada"]] = Campo(confianca="sem_dados")
    raiz_texto: Campo[str] = Campo(confianca="sem_dados")
    # forma da raiz da planta adulta; pode ter mais de uma (REGRAS.md, 5)
    raiz_tipo: Campo[list[Literal["pivotante", "fasciculada", "superficial", "profunda", "tabular", "aerea", "tuberosa", "rizoma"]]] = \
        Campo(confianca="sem_dados")
    vaso_ou_chao: Campo[Literal["vaso", "chao", "ambos"]]
    solo: Campo[list[str]]
    poda: Campo[Literal["drastica", "leve", "evitar"]]
    propagacao: Campo[list[Propagacao]]
    floracao_meses: Campo[list[Mes]]
    frutificacao_meses: Campo[list[Mes]]
    frutifera: Campo[bool]
    pets: Campo[Literal["toxica", "sem_relatos", "nao_toxica"]]  # nao_toxica: uma fonte lista a espécie assim
    abelhas: Campo[list[str]]
    aves: Campo[list[str]]
    borboletas: Campo[list[str]]
    alertas: Campo[list[Alerta]] = Campo(confianca="sem_dados")
    nomes_populares: list[NomePopular] | None = None
    variedades: list[Variedade] | None = None
    videos: list[str] = []
    revisado_em: dt.date
    revisao_notas: str = ""

    @field_validator("nomes_populares")
    @classmethod
    def _nomes_sem_repeticao(cls, v):
        chaves = [normalizar(x.nome) for x in v or []]
        if repetidos := {c for c in chaves if chaves.count(c) > 1}:
            raise ValueError(f"nome popular repetido: {', '.join(sorted(repetidos))}")
        return v

    @field_validator("variedades")
    @classmethod
    def _variedades_sem_repeticao(cls, v):
        vistos: set[str] = set()
        for x in v or []:
            chave = normalizar(x.nome)
            if chave in vistos:
                raise ValueError(f"variedade repetida: {x.nome}")
            vistos.add(chave)
        return v

    def campos(self) -> dict[str, Campo]:
        return {nome: v for nome in type(self).model_fields if isinstance(v := getattr(self, nome), Campo)}

    def citacoes(self) -> list[Citacao]:
        """Todas as citações da ficha: dos campos, dos nomes e das variedades."""
        return [c for campo in self.campos().values() for c in campo.citacoes] + \
               [c for v in [*(self.nomes_populares or []), *(self.variedades or [])] for c in v.citacoes]

    def contar_sem_dados(self) -> int:
        """Campos sem dados que importam para este tipo (`suporte` só conta em trepadeira)."""
        return sum(not c.tem_valor for n, c in self.campos().items()
                   if not (n == "suporte" and self.tipo != "trepadeira") and n not in ("sob_fiacao", "rega_quando", "raiz", "raiz_texto", "raiz_tipo"))

    def lacunas_abertas(self) -> list[str]:
        """Campos vazios que cabem neste tipo de planta e que ainda ninguém procurou."""
        return [n for n, c in self.campos().items() if not c.tem_valor and c.procurado_em is None
                and n not in COMPLEMENTOS and self.tipo in SO_DO_TIPO.get(n, (self.tipo,))]


def carregar_fontes(path: Path) -> dict[str, Fonte]:
    """Lê o registro principal e, se existir, cada `fontes.d/*.yaml` ao lado dele.

    O mesmo id em dois arquivos é aceito se a URL for igual; senão é erro.
    """
    path = Path(path)
    arquivos = [path, *sorted((path.parent / "fontes.d").glob("*.yaml"))]
    fontes: dict[str, Fonte] = {}
    for arq in arquivos:
        for d in yaml.safe_load(arq.read_text(encoding="utf-8")) or []:
            f = Fonte.model_validate(d)
            if f.id in fontes and fontes[f.id].url != f.url:
                raise ValueError(f"fonte {f.id} repetida com URLs diferentes ({arq.name})")
            fontes.setdefault(f.id, f)
    return fontes


def validar_ficha(ficha: Ficha, fontes: dict[str, Fonte]) -> list[str]:
    desconhecidas: list[str] = []
    for c in ficha.citacoes():
        if c.fonte_id not in fontes and c.fonte_id not in desconhecidas:
            desconhecidas.append(c.fonte_id)
    erros = [f"citação para fonte desconhecida: {f}" for f in desconhecidas]
    if len(ficha.fotos) > MAX_FOTOS:
        erros.append(f"fotos demais: {len(ficha.fotos)} (máximo {MAX_FOTOS})")
    if len({f.origem for f in ficha.fotos}) < len(ficha.fotos):
        erros.append("foto repetida")
    return erros


def campos_de_fonte_fraca(ficha: Ficha, fontes: dict[str, Fonte]) -> list[str]:
    """Campos com valor em que nenhuma citação é de fonte melhor que compilação, clube ou imprensa."""
    return [nome for nome, c in ficha.campos().items()
            if c.citacoes and all(e_fonte_fraca(f) for x in c.citacoes if (f := fontes.get(x.fonte_id)))]


def avisos_ficha(ficha: Ficha, fontes: dict[str, Fonte]) -> list[str]:
    """Problemas que não invalidam a ficha, mas pedem conferência (ex.: fonte fora do ar)."""
    vistas: list[str] = []
    for c in ficha.citacoes():
        f = fontes.get(c.fonte_id)
        if f is not None and f.status == "indisponivel" and c.fonte_id not in vistas:
            vistas.append(c.fonte_id)
    return [f"fonte indisponível citada: {f}" for f in vistas]


def validar_contra_catalogo(ficha: Ficha, especie) -> list[str]:
    """Confere id e nome da ficha com a espécie do catálogo (`Especie` ou None)."""
    if especie is None:
        return [f"especie_id {ficha.especie_id} não existe no catálogo"]
    if ficha.nome != especie.nome:
        return [f"nome {ficha.nome!r} difere do catálogo: {especie.nome!r}"]
    return []


def e_curada(ficha: Ficha) -> bool:
    obrigatorios = OBRIGATORIOS_POR_TIPO[ficha.tipo]
    return bool(ficha.fotos) and all(getattr(ficha, c).tem_valor for c in obrigatorios)


def passa_filtro(ficha: Ficha, filtro: Filtro) -> bool:
    regras = {
        "pets_sem_relatos": (ficha.pets, lambda v: v in ("sem_relatos", "nao_toxica")),
        "frutifera": (ficha.frutifera, lambda v: v is True),
        "abelhas": (ficha.abelhas, lambda v: len(v) > 0),
        "aves": (ficha.aves, lambda v: len(v) > 0),
        "vaso": (ficha.vaso_ou_chao, lambda v: v in ("vaso", "ambos")),
    }
    campo, regra = regras[filtro]
    return campo.tem_valor and regra(campo.valor)


def passa_calcada(ficha: Ficha, *, tem_fio: bool, largura_m: float) -> bool:
    """Fonte indica calçada E o porte conhecido cabe na fiação e na largura informadas."""
    if not (ficha.calcada.tem_valor and ficha.calcada.valor == "apta" and ficha.porte_m.tem_valor):
        return False
    if largura_m < LARGURA_MIN_CALCADA_M:
        return False
    porte = ficha.porte_m.valor
    if tem_fio:  # só pequeno porte, e nunca se uma fonte vetar a fiação
        vetada = ficha.sob_fiacao.tem_valor and ficha.sob_fiacao.valor is False
        return porte <= PORTE_PEQUENO_M and not vetada
    if porte <= PORTE_PEQUENO_M:
        return True
    if porte <= PORTE_MEDIO_M:
        return largura_m >= LARGURA_MEDIO_M
    return largura_m >= LARGURA_GRANDE_M


def nomes_populares_das_fichas(fichas_dir: Path) -> dict[int, list[str]]:
    """`nome_popular_principal` de cada ficha válida, para entrar na busca do catálogo."""
    nomes: dict[int, list[str]] = {}
    for f in _fichas_validas(fichas_dir):
        nomes.setdefault(f.especie_id, []).append(f.nome_popular_principal)
    return nomes


def outros_nomes_das_fichas(fichas_dir: Path) -> dict[int, list[str]]:
    """Os `nomes_populares` de cada ficha válida, para a busca."""
    return {f.especie_id: [n.nome for n in f.nomes_populares] for f in _fichas_validas(fichas_dir) if f.nomes_populares}


def variedades_das_fichas(fichas_dir: Path) -> dict[int, list[str]]:
    """Nomes das variedades de cada ficha válida que tem variedades."""
    nomes: dict[int, list[str]] = {}
    for f in _fichas_validas(fichas_dir):
        if f.variedades:
            nomes.setdefault(f.especie_id, []).extend(v.nome for v in f.variedades)
    return nomes


def _fichas_validas(fichas_dir: Path):
    for arq in sorted(Path(fichas_dir).glob("*.json")):
        try:
            yield Ficha.model_validate_json(arq.read_text(encoding="utf-8"))
        except ValueError:
            continue


def ids_curados(fichas_dir: Path) -> set[int]:
    """Os ids das espécies cuja ficha aparece no site."""
    return {f.especie_id for f in _fichas_validas(fichas_dir) if e_curada(f)}


def apelidos_de_variedades(populares: list[str], variedades: list[str]) -> list[str]:
    """Apelidos de busca das variedades: "<popular> <variedade>" para cada nome popular (da ficha e da Flora)
    e a variedade sozinha. Variedade que já começa com um nome popular vale como está. Sem repetir texto
    normalizado; vale a primeira grafia."""
    saida: dict[str, str] = {}
    for v in variedades:
        nv = normalizar(v)
        if not any(nv == (np := normalizar(p)) or nv.startswith(np + " ") for p in populares):
            for p in populares:
                saida.setdefault(normalizar(f"{p} {v}"), f"{p} {v}")
        saida.setdefault(nv, v)
    return list(saida.values())
