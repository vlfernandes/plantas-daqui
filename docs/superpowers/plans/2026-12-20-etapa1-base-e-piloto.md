# Etapa 1 — Base de dados + piloto de curadoria — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ter o catálogo das ~35 mil nativas consultável por CEP (CEP → município → estado + biomas → espécies), o formato de ficha curada com fontes e regras de publicação, e 10 fichas-piloto feitas pelo processo extração → revisão por agente.

**Architecture:** Pacote Python `nativas/` com leitores puros (Flora e Funga do Brasil, IBGE, ViaCEP, iNaturalist) que alimentam um SQLite (`data/catalogo.sqlite`). Fichas curadas ficam como arquivos JSON versionados em `curadoria/fichas/`, validadas por um schema pydantic — assim cada mudança de curadoria vira um diff revisável. O site (etapa 3) vai consumir o SQLite + JSONs.

**Tech Stack:** Python 3.12, pytest, pydantic v2, httpx, xlrd, sqlite3 (stdlib).

**Spec:** [docs/2026-12-20-plantas-nativas-design.md](../../2026-12-20-plantas-nativas-design.md) · pesquisa de fontes: [pesquisa.md](../../../pesquisa.md)

**Esta é a etapa 1 de 3.** Etapa 2: curadoria em escala (~200 fichas, ≥20 por bioma, vendedores). Etapa 3: site mobile-first. Cada uma ganha seu próprio plano depois que a anterior estiver pronta.

## Global Constraints

- Fonte do catálogo: Flora e Funga do Brasil, DwC-A em `https://ipt.jbrj.gov.br/jbrj/archive.do?r=lista_especies_flora_brasil` — licença **CC-BY 4.0**, atribuição obrigatória.
- Biomas (grafia exata, igual nas duas fontes): `Amazônia`, `Caatinga`, `Cerrado`, `Mata Atlântica`, `Pampa`, `Pantanal`.
- IBGE: `Lista_Municipio_Bioma_250mil.xls` (colunas `CD_GEOCMU`, `NM_MUNICIP`, `BIOMA`; um município pode ter várias linhas) e `Bioma_Predominante_por_Municipio_2024.csv` (UTF-8 com BOM, `;`, colunas `Geocódigo;Nome do município;Sigla da UF;Bioma predominante`), ambos em `https://geoftp.ibge.gov.br/informacoes_ambientais/estudos_ambientais/biomas/documentos/`.
- Fotos só com licença `cc0`, `cc-by` ou `cc-by-sa`, sempre com autor e link de origem.
- Todo campo de cultivo/fauna tem `confianca` ∈ {`confirmado` (≥2 fontes distintas), `uma_fonte` (≥1), `sem_dados` (valor nulo)}.
- Campo `sem_dados` **nunca** passa num filtro. Pets **nunca** recebe valor "seguro" — os valores são `toxica` e `sem_relatos`.
- Ficha "curada" exige: ≥1 foto licenciada + `porte`, `luz` e `rega` com valor e fonte.
- Textos das fichas em português simples, com palavras próprias — nunca copiar frases das fontes.
- Arquivos baixados ficam em `data/raw/` (fora do git); código nunca é executado de dentro de `data/raw/`.

## Review Focus

1. CEP digitado com hífen, espaços ou ponto (`01001-000`, ` 01001 000 `) deve funcionar; CEP com menos de 8 dígitos ou inexistente deve dar erro claro, não exceção genérica. → Task 3
2. Município com mais de um bioma (ex.: muitos em MG/GO) deve listar espécies de **todos** os biomas, com o predominante primeiro. → Task 2 e Task 4
3. Espécie nativa em alguns estados e exótica em outros só conta como nativa nos estados marcados `Nativa`. → Task 1
4. Busca por nome popular sem acento e em qualquer caixa (`ipe`, `PITANGA`) deve achar `ipê`, `pitanga`. → Task 4
5. Ficha citando uma fonte que não existe em `fontes.yaml`, ou `confirmado` com uma fonte só, deve ser rejeitada pelo validador. → Task 5

---

### Task 1: Projeto + leitor da Flora e Funga do Brasil

**Files:**
- Create: `pyproject.toml`, `.gitignore` (inclui `data/`, `.venv/`), `nativas/__init__.py`, `nativas/flora.py`
- Create: `tests/fixtures/flora/{taxon,distribution,speciesprofile,vernacularname}.txt`
- Test: `tests/test_flora.py`

**Interfaces:**
- Produces: `@dataclass(frozen=True) class Especie: id: int; nome: str` (gênero + epíteto, sem autor) `; nome_cientifico: str` (com autor) `; familia: str; grupo: str` (`Angiospermas`|`Gimnospermas`|`Samambaias e Licófitas`) `; formas_vida: tuple[str, ...]; estados: tuple[str, ...]` (UF, ex. `"SP"`) `; biomas: tuple[str, ...]; endemica: bool; nomes_populares: tuple[str, ...]; url_flora: str`
- Produces: `load_native_species(dwca_dir: Path) -> list[Especie]`

Regras: só `kingdom == "Plantae"`, `taxonRank == "ESPECIE"`, `taxonomicStatus == "NOME_ACEITO"`, grupo (2º item de `higherClassification` separado por `;`) entre os três acima (exclui `Algas` e `Briófitas`), e ≥1 linha de distribuição com `establishmentMeans == "Nativa"`. `estados` e `biomas` vêm **só** das linhas `Nativa` (`locationID` sem o prefixo `BR-`; biomas = união de `phytogeographicDomain` do JSON em `occurrenceRemarks`). `endemica` = `endemism == "Endemica"` em alguma linha. `formas_vida` = `lifeForm` do JSON em `speciesprofile.txt` (coluna 2; pode estar vazia). Arquivos são TSV UTF-8, cabeçalho na 1ª linha, sem aspas.

- [ ] **Step 1: `git init`, criar venv e `pyproject.toml`** com deps `pydantic>=2`, `httpx`, `xlrd`, dev `pytest`. Rodar `pip install -e '.[dev]'`. Esperado: instala sem erro.

- [ ] **Step 2: Escrever fixtures** com 6 táxons copiando o formato real (ver amostras abaixo): (10560) *Eugenia uniflora* L., aceita, Angiospermas, Myrtaceae, `Arbusto`, `Nativa` em `BR-ES` e `BR-MS` com biomas `["Caatinga","Cerrado","Mata Atlântica","Pampa"]`, `Não endemica`, nomes `pitangueira`, `pitanga`; (36895) um `SINONIMO`; (900) espécie só `Exótica` em `BR-SP`; (901) espécie `Nativa` em `BR-BA` (`["Caatinga"]`, `Endemica`) e `Exótica` em `BR-SP`; (902) alga aceita nativa; (903) `GENERO` aceito.
  Amostra de linha real de `distribution.txt`: `10560\tBR-ES\tBR\tNativa\t{"endemism":"Não endemica","phytogeographicDomain":["Caatinga","Cerrado","Mata Atlântica","Pampa"]}`. De `speciesprofile.txt`: `10560\t{"lifeForm":["Arbusto"],"habitat":["Terrícola"],"vegetationType":[...]}\t`.

- [ ] **Step 3: Escrever o teste que falha**

```python
def test_carrega_so_nativas_aceitas_vasculares():
    esp = {e.id: e for e in load_native_species(FIXTURES / "flora")}
    assert set(esp) == {10560, 901}

def test_campos_da_pitangueira():
    e = {e.id: e for e in load_native_species(FIXTURES / "flora")}[10560]
    assert e.nome == "Eugenia uniflora"
    assert e.familia == "Myrtaceae"
    assert e.formas_vida == ("Arbusto",)
    assert set(e.estados) == {"ES", "MS"}
    assert set(e.biomas) == {"Caatinga", "Cerrado", "Mata Atlântica", "Pampa"}
    assert e.endemica is False
    assert set(e.nomes_populares) == {"pitangueira", "pitanga"}

def test_estados_so_onde_e_nativa():
    e = {e.id: e for e in load_native_species(FIXTURES / "flora")}[901]
    assert e.estados == ("BA",)
    assert e.endemica is True
```

- [ ] **Step 4: Rodar** `pytest tests/test_flora.py -v` — esperado: FAIL (`load_native_species` não existe).
- [ ] **Step 5: Implementar** `Especie` e `load_native_species` em `nativas/flora.py` (leitura com `csv` em modo TSV, `quoting=csv.QUOTE_NONE`, `field_size_limit` alto; `json.loads` nos campos JSON).
- [ ] **Step 6: Rodar** `pytest tests/test_flora.py -v` — esperado: PASS.
- [ ] **Step 7: Commit** `feat: leitor da Flora e Funga do Brasil (nativas vasculares)`.

---

### Task 2: Municípios e biomas (IBGE)

**Files:**
- Create: `nativas/ibge.py`
- Test: `tests/test_ibge.py`

**Interfaces:**
- Produces: `@dataclass(frozen=True) class Municipio: geocodigo: int; nome: str; uf: str; biomas: tuple[str, ...]` (predominante primeiro, depois os demais em ordem alfabética)
- Produces: `combinar_biomas(linhas_lista: Iterable[tuple[int, str, str]], linhas_predominante: Iterable[tuple[int, str, str, str]]) -> dict[int, Municipio]` — lógica pura (lista: geocódigo, nome, bioma; predominante: geocódigo, nome, uf, bioma).
- Produces: `load_municipios(xls_path: Path, csv_path: Path) -> dict[int, Municipio]` — lê os arquivos (xlrd; `CD_GEOCMU` vem como float → `int`; CSV com `encoding="utf-8-sig"`, `;`) e chama `combinar_biomas`.

Município presente só no CSV (lista de 2019 é mais antiga) usa só o bioma predominante; nome e UF vêm do CSV.

- [ ] **Step 1: Escrever o teste que falha**

```python
def test_municipio_com_dois_biomas_predominante_primeiro():
    lista = [(3100203, "ABAETÉ", "Cerrado"), (3100203, "ABAETÉ", "Mata Atlântica")]
    pred = [(3100203, "Abaeté", "MG", "Mata Atlântica")]
    m = combinar_biomas(lista, pred)[3100203]
    assert m.biomas == ("Mata Atlântica", "Cerrado")
    assert (m.nome, m.uf) == ("Abaeté", "MG")

def test_municipio_so_no_csv():
    m = combinar_biomas([], [(5300108, "Brasília", "DF", "Cerrado")])[5300108]
    assert m.biomas == ("Cerrado",)
```

- [ ] **Step 2: Rodar** `pytest tests/test_ibge.py -v` — esperado: FAIL.
- [ ] **Step 3: Implementar** `Municipio`, `combinar_biomas`, `load_municipios` em `nativas/ibge.py`.
- [ ] **Step 4: Rodar** `pytest tests/test_ibge.py -v` — esperado: PASS.
- [ ] **Step 5: Commit** `feat: municípios e biomas do IBGE`.

---

### Task 3: CEP → município (ViaCEP)

**Files:**
- Create: `nativas/cep.py`
- Test: `tests/test_cep.py`

**Interfaces:**
- Produces: `class CepInvalido(ValueError)`, `class CepNaoEncontrado(LookupError)`
- Produces: `normalizar_cep(cep: str) -> str` — remove tudo que não for dígito; exige exatamente 8 dígitos, senão `CepInvalido`.
- Produces: `cep_para_geocodigo(cep: str, get_json: Callable[[str], dict] = _viacep_get) -> int` — chama `https://viacep.com.br/ws/{cep}/json/`; resposta `{"erro": true}` (ViaCEP devolve booleano ou a string `"true"`) → `CepNaoEncontrado`; senão `int(resp["ibge"])`. `_viacep_get` usa `httpx.get(url, timeout=10).json()`.

Busca por nome de cidade e GPS ficam para a etapa 3 (site), onde a UI define o formato.

- [ ] **Step 1: Escrever o teste que falha**

```python
@pytest.mark.parametrize("entrada", ["01001-000", " 01001 000 ", "01.001-000", "01001000"])
def test_normaliza(entrada):
    assert normalizar_cep(entrada) == "01001000"

@pytest.mark.parametrize("entrada", ["0100100", "abc", "", "010010000"])
def test_cep_invalido(entrada):
    with pytest.raises(CepInvalido):
        normalizar_cep(entrada)

def test_cep_ok():
    assert cep_para_geocodigo("01001-000", lambda url: {"ibge": "3550308"}) == 3550308

@pytest.mark.parametrize("erro", [True, "true"])
def test_cep_nao_encontrado(erro):
    with pytest.raises(CepNaoEncontrado):
        cep_para_geocodigo("99999999", lambda url: {"erro": erro})
```

- [ ] **Step 2: Rodar** `pytest tests/test_cep.py -v` — esperado: FAIL.
- [ ] **Step 3: Implementar** em `nativas/cep.py`.
- [ ] **Step 4: Rodar** `pytest tests/test_cep.py -v` — esperado: PASS.
- [ ] **Step 5: Commit** `feat: CEP para município via ViaCEP`.

---

### Task 4: Catálogo SQLite + consultas

**Files:**
- Create: `nativas/catalogo.py`, `scripts/construir_catalogo.py`
- Test: `tests/test_catalogo.py`

**Interfaces:**
- Consumes: `Especie`, `load_native_species` (Task 1); `Municipio`, `load_municipios` (Task 2)
- Produces: `construir_catalogo(especies: Iterable[Especie], municipios: Iterable[Municipio], db_path: Path) -> None` — recria o banco do zero. Tabelas: `especie`, `especie_estado(especie_id, uf)`, `especie_bioma(especie_id, bioma)`, `nome_popular(especie_id, nome, nome_busca)`, `municipio(geocodigo, nome, uf)`, `municipio_bioma(geocodigo, bioma, ordem)`, `meta(chave, valor)` (guarda data do download e versão do DwC-A).
- Produces: `especies_para_municipio(db_path: Path, geocodigo: int, biomas_extra: Sequence[str] = ()) -> list[Especie]` — espécie entra se é nativa na UF do município **e** tem bioma em comum com os biomas do município (+ `biomas_extra`). Ordem: por nome. (Ranking por fauna fica para a etapa 3, quando houver fichas.)
- Produces: `buscar_por_nome(db_path: Path, termo: str, limite: int = 20) -> list[Especie]` — casa no nome científico ou popular, sem acento e sem caixa (`nome_busca` = `unicodedata.normalize("NFKD")` sem combinantes, minúsculo); prefixo de palavra primeiro, depois substring.
- Produces: `get_especie(db_path: Path, especie_id: int) -> Especie | None`

`scripts/construir_catalogo.py`: baixa o DwC-A (zip) e os dois arquivos do IBGE para `data/raw/` (pula se já existir e não houver `--forcar`), extrai o zip em `data/raw/flora/`, constrói `data/catalogo.sqlite`, imprime contagens.

- [ ] **Step 1: Escrever o teste que falha** (usa as fixtures da Task 1 e municípios construídos à mão)

```python
def test_especies_por_municipio_multibioma(tmp_path):
    db = tmp_path / "c.sqlite"
    construir_catalogo(load_native_species(FIX / "flora"),
        [Municipio(3205309, "Vitória", "ES", ("Mata Atlântica",)),
         Municipio(2927408, "Salvador", "BA", ("Mata Atlântica", "Caatinga"))], db)
    assert [e.id for e in especies_para_municipio(db, 3205309)] == [10560]
    assert [e.id for e in especies_para_municipio(db, 2927408)] == [901]  # 10560 não é nativa na BA na fixture

def test_bioma_extra(tmp_path):
    db = tmp_path / "c.sqlite"
    construir_catalogo(load_native_species(FIX / "flora"),
        [Municipio(5003207, "Corumbá", "MS", ("Pantanal",))], db)
    assert especies_para_municipio(db, 5003207) == []
    assert [e.id for e in especies_para_municipio(db, 5003207, ["Cerrado"])] == [10560]

@pytest.mark.parametrize("termo", ["pitanga", "PITANGA", "Pitánga", "eugenia"])
def test_busca_sem_acento_e_caixa(tmp_path, termo):
    db = tmp_path / "c.sqlite"
    construir_catalogo(load_native_species(FIX / "flora"), [], db)
    assert buscar_por_nome(db, termo)[0].id == 10560
```

- [ ] **Step 2: Rodar** `pytest tests/test_catalogo.py -v` — esperado: FAIL.
- [ ] **Step 3: Implementar** `nativas/catalogo.py` (sqlite3 da stdlib, índices em `especie_estado(uf)`, `especie_bioma(bioma)`, `nome_popular(nome_busca)`).
- [ ] **Step 4: Rodar** `pytest tests/test_catalogo.py -v` — esperado: PASS.
- [ ] **Step 5: Implementar e rodar** `python scripts/construir_catalogo.py`. Esperado: imprime entre **34.000 e 37.000** espécies nativas (contagem de referência em 01/12/2026: 35.296) e **5.570–5.575** municípios.
- [ ] **Step 6: Checagem manual de sanidade** com um REPL: `especies_para_municipio(db, 3550308)` (São Paulo) contém *Eugenia uniflora*; `buscar_por_nome(db, "ipe")` retorna ipês. Anotar resultado no commit.
- [ ] **Step 7: Commit** `feat: catálogo SQLite com consulta por município e busca por nome`.

---

### Task 5: Formato da ficha curada + regras de publicação

**Files:**
- Create: `nativas/ficha.py`, `curadoria/fontes.yaml`, `scripts/validar_fichas.py`
- Create: `tests/fixtures/fichas/{boa.json,confirmado_uma_fonte.json,fonte_inexistente.json}`
- Test: `tests/test_ficha.py`

**Interfaces:**
- Produces (pydantic v2):
  - `Fonte(id: str, titulo: str, autor: str, ano: int | None, url: str, licenca: str)` — registro em `curadoria/fontes.yaml` (lista).
  - `Citacao(fonte_id: str, local: str)` — `local` = página/seção/trecho curto de referência.
  - `Campo[T](valor: T | None, citacoes: list[Citacao] = [], confianca: Literal["confirmado","uma_fonte","sem_dados"])` com validação: `valor is None` ⇔ `sem_dados` ⇔ sem citações; `uma_fonte` ⇒ ≥1 citação; `confirmado` ⇒ ≥2 `fonte_id` distintos.
  - `Foto(url: str, autor: str, licenca: Literal["cc0","cc-by","cc-by-sa"], origem: str)`
  - `Ficha` com: `especie_id: int`, `nome: str`, `nome_popular_principal: str`, `resumo: str`, `fotos: list[Foto]`, e campos `Campo` conforme a tabela 5.2 do spec:
    `luz: Campo[list[Literal["sol_pleno","meia_sombra","sombra"]]]`, `rega: Campo[Literal["pouca","media","muita"]]`, `porte_m: Campo[float]`, `crescimento: Campo[Literal["lento","medio","rapido"]]`, `calcada: Campo[Literal["apta","nao_recomendada"]]`, `vaso_ou_chao: Campo[Literal["vaso","chao","ambos"]]`, `solo: Campo[list[str]]`, `poda: Campo[Literal["drastica","leve","evitar"]]`, `propagacao: Campo[list[Literal["semente","estaquia","alporquia","divisao","rebrota"]]]`, `floracao_meses: Campo[list[int]]`, `frutificacao_meses: Campo[list[int]]`, `frutifera: Campo[bool]`, `pets: Campo[Literal["toxica","sem_relatos"]]`, `abelhas: Campo[list[str]]`, `aves: Campo[list[str]]`, `borboletas: Campo[list[str]]`, `videos: list[str] = []`, `revisado_em: date`, `revisao_notas: str = ""`.
- Produces: `carregar_fontes(path: Path) -> dict[str, Fonte]`; `validar_ficha(ficha: Ficha, fontes: dict[str, Fonte]) -> list[str]` (lista de erros: citação com `fonte_id` fora do registro); `e_curada(ficha: Ficha) -> bool`; `passa_filtro(ficha: Ficha, filtro: Literal["calcada","seguro_pets","frutifera","abelhas","aves","vaso"]) -> bool`.
- `passa_filtro`: `calcada` ⇒ `calcada.valor == "apta"`; `seguro_pets` ⇒ `pets.valor == "sem_relatos"`; `frutifera` ⇒ `frutifera.valor is True`; `abelhas`/`aves` ⇒ lista não vazia; `vaso` ⇒ `vaso_ou_chao.valor in ("vaso","ambos")`. `sem_dados` ⇒ sempre `False`.
- `scripts/validar_fichas.py`: valida todo `curadoria/fichas/*.json`, imprime por ficha: ok/erros, curada sim/não, nº de campos `sem_dados`; sai com código 1 se alguma for inválida.

`curadoria/fontes.yaml` começa com as fontes de `pesquisa.md` seções 2–3 (Flora e Funga do Brasil; Embrapa *Espécies Arbóreas Brasileiras* vols 1–5; IMA-SC nativas paisagísticas; Prefeitura SP arbustivas; Embrapa calendário de plantas p/ abelhas sem ferrão; Embrapa Meliponicultura 500 perguntas cap. 6; ATLANTIC-FRUGIVORY; Manual MSD Veterinário; RAS/MAPA quadro 14.1; Guia de germinação ICMBio), cada uma com id curto (`embrapa-arboreas-v1`…), URL e licença conforme a pesquisa.

- [ ] **Step 1: Escrever as fixtures de ficha** (uma válida e curada; uma com `confianca: "confirmado"` e uma só fonte; uma citando `fonte_id: "nao-existe"`).
- [ ] **Step 2: Escrever o teste que falha**

```python
def test_confirmado_exige_duas_fontes():
    with pytest.raises(ValidationError):
        Ficha.model_validate_json((FIX / "fichas/confirmado_uma_fonte.json").read_text())

def test_fonte_inexistente():
    f = Ficha.model_validate_json((FIX / "fichas/fonte_inexistente.json").read_text())
    assert validar_ficha(f, FONTES) == ["citação para fonte desconhecida: nao-existe"]

def test_boa_e_curada():
    f = Ficha.model_validate_json((FIX / "fichas/boa.json").read_text())
    assert validar_ficha(f, FONTES) == [] and e_curada(f)

def test_sem_foto_nao_e_curada():
    f = carregar_boa(); f.fotos = []
    assert not e_curada(f)

def test_sem_dados_nunca_passa_filtro():
    f = carregar_boa()
    f.pets = Campo(valor=None, confianca="sem_dados")
    f.calcada = Campo(valor=None, confianca="sem_dados")
    assert not passa_filtro(f, "seguro_pets") and not passa_filtro(f, "calcada")

def test_foto_com_licenca_nc_rejeitada():
    with pytest.raises(ValidationError):
        Foto(url="u", autor="a", licenca="cc-by-nc", origem="o")
```

- [ ] **Step 3: Rodar** `pytest tests/test_ficha.py -v` — esperado: FAIL.
- [ ] **Step 4: Implementar** `nativas/ficha.py`, `curadoria/fontes.yaml`, `scripts/validar_fichas.py` (adicionar `pyyaml` às deps).
- [ ] **Step 5: Rodar** `pytest -v` — esperado: tudo PASS.
- [ ] **Step 6: Commit** `feat: formato da ficha curada, registro de fontes e validador`.

---

### Task 6: Fotos licenciadas (iNaturalist)

**Files:**
- Create: `nativas/fotos.py`
- Create: `tests/fixtures/inat_taxa_eugenia.json` (resposta real gravada de `https://api.inaturalist.org/v1/taxa?q=Eugenia%20uniflora&rank=species&locale=pt-BR` + `/v1/taxa/{id}` com `taxon_photos`)
- Test: `tests/test_fotos.py`

**Interfaces:**
- Consumes: `Foto` (Task 5)
- Produces: `fotos_licenciadas(nome: str, get_json: Callable[[str], dict] = _inat_get, maximo: int = 5) -> list[Foto]` — acha o táxon cujo `name == nome` exatamente (senão `[]`), busca `/v1/taxa/{id}`, percorre `taxon_photos[].photo`, mantém só `license_code` em {`cc0`,`cc-by`,`cc-by-sa`}, usa `medium_url` (ou `url` trocando `square` por `medium`), `attribution` como autor e `https://www.inaturalist.org/photos/{id}` como origem.
- `_inat_get` respeita ≤1 requisição/segundo (sleep simples) e envia `User-Agent` genérico do projeto (sem dados pessoais).

- [ ] **Step 1: Gravar a fixture** com uma chamada real (curl) e conferir que contém fotos com licenças mistas; se não houver nenhuma NC na resposta, editar uma entrada da fixture para `cc-by-nc` para o teste cobrir o filtro.
- [ ] **Step 2: Escrever o teste que falha**

```python
def test_filtra_licencas():
    fotos = fotos_licenciadas("Eugenia uniflora", fake_get_from_fixture)
    assert fotos and all(f.licenca in {"cc0", "cc-by", "cc-by-sa"} for f in fotos)
    assert all(f.origem.startswith("https://www.inaturalist.org/photos/") for f in fotos)

def test_nome_inexistente():
    assert fotos_licenciadas("Nada inexistente", lambda url: {"results": []}) == []
```

- [ ] **Step 3: Rodar** `pytest tests/test_fotos.py -v` — esperado: FAIL.
- [ ] **Step 4: Implementar** `nativas/fotos.py`.
- [ ] **Step 5: Rodar** `pytest tests/test_fotos.py -v` — esperado: PASS.
- [ ] **Step 6: Commit** `feat: busca de fotos com licença livre no iNaturalist`.

---

### Task 7: Processo de curadoria (prompts dos agentes)

**Files:**
- Create: `curadoria/prompts/extracao.md`, `curadoria/prompts/revisao.md`, `curadoria/README.md`
- Create: `curadoria/biblioteca/` (PDFs baixados; no `.gitignore`, só o índice em `fontes.yaml` vai pro git)

**Interfaces:**
- Consumes: schema `Ficha`, `fontes.yaml` (Task 5), `fotos_licenciadas` (Task 6), `get_especie` (Task 4)

Conteúdo obrigatório dos prompts (decisões do spec 5.5):
- **extracao.md** — entrada: `especie_id`, nome científico, nomes populares (do catálogo) e a lista de fontes da biblioteca. O agente: (1) procura a espécie em cada fonte (incluindo sinônimos do catálogo se necessário); (2) preenche cada campo **só** com o que achar, registrando `fonte_id` + página/seção; (3) campo sem fonte → `sem_dados`; (4) pode buscar na web fontes novas confiáveis (instituições, artigos, órgãos públicos) e, se usar, adiciona a fonte em `fontes.yaml` com URL e licença; (5) nunca usa PDFs piratas, nunca copia frases; (6) roda `fotos_licenciadas`; (7) escreve `curadoria/fichas/<slug>.json` e roda `scripts/validar_fichas.py`.
- **revisao.md** — agente **independente** (não viu a extração): para cada campo com valor, abre a fonte citada e confere se ela diz aquilo; procura contradição nas outras fontes; ajusta `confianca`, corrige ou rebaixa para `sem_dados`; para `pets`, `calcada` e invasora/ameaçada exige citação explícita confirmada; escreve um resumo em `revisao_notas` (o que mudou e por quê) e atualiza `revisado_em`; marca divergências não resolvidas com prefixo `DIVERGENTE:` nas notas para o idealizador olhar.
- **README.md** — como rodar o ciclo para uma espécie (extração → revisão → validar → commit), em 5–6 linhas.

- [ ] **Step 1: Escrever os três arquivos** conforme acima.
- [ ] **Step 2: Baixar para `curadoria/biblioteca/`** os PDFs abertos listados em `fontes.yaml` (só os de domínio institucional — Embrapa, IMA-SC, Prefeitura SP, MAPA, ICMBio). Esperado: todos baixados; links quebrados anotados em `fontes.yaml` com `status: indisponivel`.
- [ ] **Step 3: Commit** `docs: prompts e fluxo de curadoria`.

---

### Task 8: Piloto — 10 fichas

**Files:**
- Create: `curadoria/fichas/*.json` (10), `curadoria/piloto-relatorio.md`

**Interfaces:**
- Consumes: tudo das Tasks 4–7.

Espécies do piloto (mistura de biomas e portes; conferir cada nome no catálogo com `buscar_por_nome` — se o nome aceito for outro, usar o aceito):
pitangueira (*Eugenia uniflora*), jabuticabeira (*Plinia cauliflora*), aroeira-pimenteira (*Schinus terebinthifolia*), ipê-amarelo (*Handroanthus chrysotrichus*), quaresmeira (*Pleroma granulosum*), cipó-de-são-joão (*Pyrostegia venusta*), azulzinha (*Evolvulus glomeratus*), pequizeiro (*Caryocar brasiliense*, Cerrado), mandacaru (*Cereus jamacaru*, Caatinga), butiá (*Butia odorata*, Pampa).

- [ ] **Step 1: Para cada espécie, rodar a extração** (um subagente por espécie com `curadoria/prompts/extracao.md`).
- [ ] **Step 2: Para cada ficha, rodar a revisão** (subagente novo com `curadoria/prompts/revisao.md`).
- [ ] **Step 3: Rodar** `python scripts/validar_fichas.py` — esperado: 10 válidas, código de saída 0.
- [ ] **Step 4: Escrever `curadoria/piloto-relatorio.md`**: quantas curadas (meta: **≥7 de 10**), % de campos `sem_dados` por campo (tabela), quais fontes mais renderam, divergências marcadas, tempo/tokens aproximados por ficha, e recomendação para a etapa 2 (fontes a adicionar, campos a simplificar).
- [ ] **Step 5: Commit** `feat: piloto de 10 fichas curadas + relatório`.
- [ ] **Step 6: Entregar ao idealizador** o relatório + 2–3 fichas sorteadas para a olhada por cima.
