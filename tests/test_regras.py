"""Trava das regras: um lugar só (REGRAS.md), de acordo com o código e com os dados.

Se este teste falhar porque você escreveu uma regra em outro arquivo, leve a regra para REGRAS.md.
"""
from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path
from typing import Literal, get_args, get_origin

import pytest

from nativas import ficha as f

RAIZ = Path(__file__).resolve().parent.parent
REGRAS = (RAIZ / "REGRAS.md").read_text(encoding="utf-8")
# Relatórios e planos datados: contam o que aconteceu, não valem como regra (dito em AGENTS.md).
HISTORIA = ("docs/20", "docs/superpowers/", "curadoria/lotes/", "curadoria/pesquisa/", "curadoria/completar/",
            "curadoria/etapa2-relatorio.md", "curadoria/piloto-relatorio.md", ".impeccable/", "testes-de-uso/")
PROMPTS = {"manuais.md", "mudas.md", "nomes.md", "pesquisa.md", "revisao.md", "selecao.md"}


def _documentos() -> dict[str, str]:
    nomes = subprocess.run(["git", "ls-files", "--cached", "--others", "--exclude-standard", "*.md"], cwd=RAIZ,
                           capture_output=True, text=True, check=True).stdout.split("\n")
    return {n: (RAIZ / n).read_text(encoding="utf-8") for n in nomes
            if n and not n.startswith(HISTORIA) and (RAIZ / n).exists()}


def _literais(tipo) -> set[str]:
    """Todos os textos de Literal dentro de um tipo, por mais fundo que estejam."""
    if get_origin(tipo) is Literal:
        return {v for v in get_args(tipo) if isinstance(v, str)}
    return set().union(*(_literais(a) for a in get_args(tipo)), set())


def _valores_do_modelo() -> dict[str, set[str]]:
    campos = {}
    for nome, info in f.Ficha.model_fields.items():
        tipo = info.annotation
        if isinstance(tipo, type) and issubclass(tipo, f.Campo):
            tipo = tipo.model_fields["valor"].annotation
        if valores := _literais(tipo):
            campos[nome] = valores
    campos["confianca"] = set(get_args(f.Confianca))
    campos["alertas.tipo"] = _literais(f.Alerta.model_fields["tipo"].annotation)
    campos["alertas.para"] = _literais(f.Alerta.model_fields["para"].annotation)
    campos["fotos.licenca"] = _literais(f.Foto.model_fields["licenca"].annotation)
    return campos


def test_todo_valor_aceito_pelo_codigo_esta_nas_regras():
    valores = _valores_do_modelo()
    assert {"pets", "raiz", "calcada", "luz"} <= valores.keys()  # a leitura do modelo funcionou
    faltam = {c: sorted(v for v in vs if f"`{v}`" not in REGRAS) for c, vs in valores.items()}
    assert not {c: v for c, v in faltam.items() if v}, "valor novo no código sem regra em REGRAS.md"


# Falar de um destes valores fora de REGRAS.md é repetir uma regra: foi assim que elas se espalharam.
VALORES_DE_RISCO = ("sem_relatos", "nao_toxica", "nao_recomendada", "precisa_de_espaco", "comportada", "apta")


def test_regra_so_em_regras_md():
    achados = [f"{nome}: `{v}`" for nome, texto in _documentos().items() if nome != "REGRAS.md"
               for v in VALORES_DE_RISCO if f"`{v}`" in texto]
    assert not achados, "regra escrita fora de REGRAS.md"


def test_nao_nasce_prompt_novo_com_regras():
    assert {p.name for p in (RAIZ / "curadoria/prompts").iterdir()} == PROMPTS, \
        "regra nova vai em REGRAS.md; jeito de trabalhar vai num dos prompts que já existem"


def test_documentos_nao_trazem_contagem_que_envelhece():
    rx = re.compile(r"\b\d[\d.]*\s+(?:fichas|fontes|espécies curadas|plantas com ficha)\b")
    achados = [f"{n}: {m[0]}" for n, t in _documentos().items() for m in rx.finditer(t)]
    assert not achados


def test_links_dos_documentos_existem():
    quebrados = []
    for nome, texto in _documentos().items():
        for alvo in re.findall(r"\]\(([^)#\s]+)(?:#[^)]*)?\)", texto):
            if not re.match(r"[a-z]+:", alvo) and not (RAIZ / nome).parent.joinpath(alvo).exists():
                quebrados.append(f"{nome}: {alvo}")
    assert not quebrados


def test_toda_ia_comeca_pelo_mesmo_guia():
    assert (RAIZ / "CLAUDE.md").read_text(encoding="utf-8").strip() == "@AGENTS.md"
    assert "(REGRAS.md)" in (RAIZ / "AGENTS.md").read_text(encoding="utf-8")


def test_medidas_da_calcada_iguais_no_codigo_e_nas_regras():
    m = lambda x: f"{x:.2f}".replace(".", ",") if x % 1 else str(int(x))
    minima, media, grande = map(m, (f.LARGURA_MIN_CALCADA_M, f.LARGURA_MEDIO_M, f.LARGURA_GRANDE_M))
    peq, med = m(f.PORTE_PEQUENO_M), m(f.PORTE_MEDIO_M)
    for linha in (f"| menos de {minima} m | não plantar | não plantar |",
                  f"| de {minima} m a {media} m | pequena, até {peq} m | pequena, até {peq} m |",
                  f"| de {media} m a {grande} m | até média, {med} m | pequena, até {peq} m |",
                  f"| {grande} m ou mais | grande | pequena, até {peq} m |"):
        assert linha in REGRAS


def test_campos_obrigatorios_iguais_no_codigo_e_nas_regras():
    parte = REGRAS.split("## 10.")[1].split("## 11.")[0]
    nas_regras = {}
    for linha in re.findall(r"^- (`.+)$", parte, re.M):
        tipos, campos = linha.split(":")
        for t in re.findall(r"`(\w+)`", tipos):
            nas_regras[t] = tuple(re.findall(r"`(\w+)`", campos))
    assert nas_regras == f.OBRIGATORIOS_POR_TIPO


# ---- as fichas obedecem às regras que dá para checar por programa ------------------------------------

FICHAS = {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in sorted((RAIZ / "curadoria/fichas").glob("*.json"))}


def _alertas(d):
    return d.get("alertas", {}).get("valor") or []


@pytest.mark.parametrize("regra, quebra", [
    ("sem_relatos cita as duas listas",
     lambda d: d["pets"]["valor"] == "sem_relatos"
     and not {"aspca-plantas", "msd-vet-plantas"} <= {c["fonte_id"] for c in d["pets"]["citacoes"]}),
    ("alerta para pets não convive com sem_relatos",
     lambda d: d["pets"]["valor"] == "sem_relatos" and any("pets" in a.get("para", []) for a in _alertas(d))),
    ("tronco com espinhos nunca é apta",
     lambda d: d["calcada"]["valor"] == "apta" and any(
         a["tipo"] == "espinhos" and re.search(r"\btronco", a["texto"], re.I) for a in _alertas(d))),
    ("rega_quando cabe em 110 caracteres", lambda d: len(d.get("rega_quando", {}).get("valor") or "") > 110),
    ("nunca dizer que é segura", lambda d: re.search(
        r"segur[ao]s? (?:para|pra) (?:os |seus? )?(?:pets?|c[ãa]es|cachorros?|gatos?|animais)",
        " ".join([d["resumo"], *(a["texto"] for a in _alertas(d))]), re.I)),
    ("fonte que recusa robôs não é citada", lambda d: "nhm.ac.uk" in json.dumps(d)),
])
def test_fichas_obedecem(regra, quebra):
    assert len(FICHAS) > 500
    assert not [s for s, d in FICHAS.items() if quebra(d)], regra


def test_toda_fonte_tem_data_e_fonte_nova_tem_copia():
    acervo = json.loads((RAIZ / "curadoria" / "acervo.json").read_text(encoding="utf-8"))
    fontes = f.carregar_fontes(RAIZ / "curadoria" / "fontes.yaml").values()
    assert [x.id for x in fontes if not x.lida_em] == [], "falta lida_em (REGRAS.md, 1)"
    assert [x.id for x in fontes if not x.lida_aprox and x.id not in acervo] == [], \
        "fonte nova sem cópia: rode scripts/guardar_fontes.py --ids <id>"
    assert all("sha256" in x or "sem_copia" in x for x in acervo.values())


def test_lida_aprox_so_nas_fontes_antigas():
    """A data aproximada é um remendo do que já existia em 2026-12-28; fonte nova anota o dia."""
    fontes = f.carregar_fontes(RAIZ / "curadoria" / "fontes.yaml").values()
    assert [x.id for x in fontes if x.lida_aprox and str(x.lida_em) > "2026-12-28"] == []


def test_raiz_agressiva_e_o_aviso_dela_andam_juntos():
    """A ficha não pode avisar de raiz agressiva e dizer outra coisa no campo, nem o contrário."""
    brigam = []
    for arq in sorted((RAIZ / "curadoria/fichas").glob("*.json")):
        ficha = f.Ficha.model_validate_json(arq.read_text(encoding="utf-8"))
        aviso = any(a.tipo == "raiz_agressiva" for a in ficha.alertas.valor or [])
        if aviso != (ficha.raiz.valor == "agressiva"):
            brigam.append(f"{arq.stem}: raiz {ficha.raiz.valor}, aviso {'sim' if aviso else 'não'}")
    assert not brigam
