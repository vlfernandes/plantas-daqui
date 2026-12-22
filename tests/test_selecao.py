import yaml

from nativas.selecao import Candidata, carregar_candidatas, conferir, escolher


def _c(i, bioma, rank, nome=None):
    return Candidata(id=i, nome=nome or f"Sp {i}", nome_popular="", tipo="arvore", bioma=bioma, rank=rank, dados={})


def test_carrega_yaml_por_bioma_com_rank(tmp_path):
    (tmp_path / "cerrado.yaml").write_text(yaml.safe_dump({"bioma": "Cerrado", "candidatas": [
        {"id": 1, "nome": "A a", "nome_popular": "a", "tipo": "arvore"},
        {"id": 2, "nome": "B b", "nome_popular": "b", "tipo": "erva"},
    ]}), encoding="utf-8")
    (tmp_path / "final.yaml").write_text("ignorado: true", encoding="utf-8")
    cs = carregar_candidatas(tmp_path)
    assert [(c.id, c.bioma, c.rank, c.tipo) for c in cs] == [(1, "Cerrado", 0, "arvore"), (2, "Cerrado", 1, "erva")]


def test_arquivo_de_tema_usa_o_bioma_de_cada_candidata(tmp_path):
    (tmp_path / "calcada.yaml").write_text(yaml.safe_dump({"bioma": "tema", "candidatas": [
        {"id": 1, "nome": "A a", "tipo": "arvore", "bioma": "Pampa"},
        {"id": 2, "nome": "B b", "tipo": "arvore", "bioma": "Cerrado"},
    ]}), encoding="utf-8")
    (tmp_path / "lotes.yaml").write_text(yaml.safe_dump({"lotes": []}), encoding="utf-8")
    cs = carregar_candidatas(tmp_path)
    assert [(c.id, c.bioma, c.rank) for c in cs] == [(1, "Pampa", 0), (2, "Cerrado", 1)]


def test_conferir_rejeita_inexistente_nome_errado_e_bioma_errado():
    catalogo = {1: ("A a", ("Cerrado",)), 2: ("B b", ("Pampa",)), 3: ("C c", ("Cerrado",))}
    ok, rej = conferir([_c(1, "Cerrado", 0, "A a"), _c(2, "Cerrado", 1, "B b"), _c(3, "Cerrado", 2, "X x"), _c(9, "Cerrado", 3)],
                       lambda i: catalogo.get(i))
    assert [c.id for c in ok] == [1]
    assert {c.id: motivo for c, motivo in rej} == {
        2: "bioma Cerrado não consta no catálogo",
        3: "nome 'X x' difere do catálogo: 'C c'",
        9: "id não existe no catálogo",
    }


def test_escolher_cumpre_metas_contando_todos_os_biomas_da_especie():
    biomas = {1: ("Cerrado", "Pampa"), 2: ("Cerrado",), 3: ("Pampa",), 4: ("Cerrado",), 5: ("Pampa",)}
    cands = [_c(2, "Cerrado", 0), _c(1, "Cerrado", 1), _c(4, "Cerrado", 2), _c(3, "Pampa", 0), _c(5, "Pampa", 1)]
    # meta 2 por bioma: a espécie 1 conta para os dois, então bastam 2, 1 e 3
    assert escolher(cands, biomas, {"Cerrado": 2, "Pampa": 2}, total=3) == [2, 3, 1]


def test_escolher_dedup_exclui_e_completa_ate_total():
    biomas = {1: ("Cerrado",), 2: ("Cerrado",), 3: ("Pampa",), 4: ("Pampa",)}
    cands = [_c(1, "Cerrado", 0), _c(1, "Pampa", 0), _c(2, "Cerrado", 1), _c(3, "Pampa", 1), _c(4, "Pampa", 2)]
    escolha = escolher(cands, biomas, {"Cerrado": 1, "Pampa": 1}, total=3, excluir={2}, ja_feitas=[("Pampa",)])
    assert escolha[:1] == [1]           # cobre Cerrado (Pampa já coberto por uma ficha do piloto)
    assert len(escolha) == 3 and len(set(escolha)) == 3 and 2 not in escolha


def test_escolher_para_no_total_mesmo_sem_cumprir_meta():
    biomas = {i: ("Cerrado",) for i in range(10)}
    cands = [_c(i, "Cerrado", i) for i in range(10)]
    assert escolher(cands, biomas, {"Cerrado": 50}, total=4) == [0, 1, 2, 3]
