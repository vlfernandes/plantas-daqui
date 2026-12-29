from scripts.aplicar_completar import aplicar, divergencia, marcar_procurados, procurados, retirar

CIT = [{'fonte_id': 'a', 'local': 'p. 1'}]
VAZIO = {'valor': None, 'citacoes': [], 'confianca': 'sem_dados'}


def test_nao_troca_valor_que_ja_existe():
    f = {'rega': {'valor': 'pouca', 'citacoes': CIT, 'confianca': 'uma_fonte'}}
    p = {'campo': 'rega', 'valor': 'muita', 'citacoes': CIT, 'confianca': 'uma_fonte'}
    assert aplicar(f, p) == 'campo já tinha valor'
    assert f['rega']['valor'] == 'pouca'
    assert aplicar(f, p, substituir=True) is None and f['rega']['valor'] == 'muita'


def test_alerta_novo_soma_sem_repetir():
    f = {'alertas': dict(VAZIO)}
    p = {'campo': 'alerta_novo', 'valor': {'tipo': 'outro', 'texto': 'x', 'para': ['pets']}, 'citacoes': CIT}
    assert aplicar(f, p) is None
    assert f['alertas'] == {'valor': [p['valor']], 'citacoes': CIT, 'confianca': 'uma_fonte'}
    assert aplicar(f, p) == 'alerta repetido'


def test_foto_repetida_nao_entra():
    f = {'fotos': [{'url': 'u'}]}
    assert aplicar(f, {'campo': 'foto', 'valor': {'url': 'u'}}) == 'foto repetida'


def test_retirar_esvazia_o_campo_e_avisa_se_ja_estava_vazio():
    f = {'raiz_texto': {'valor': 'x', 'citacoes': CIT, 'confianca': 'uma_fonte'}}
    assert retirar(f, 'raiz_texto') is None
    assert f['raiz_texto'] == VAZIO
    assert retirar(f, 'raiz_texto') == 'nada para retirar'
    assert retirar(f, 'campo-que-nao-existe') == 'nada para retirar'


def test_divergencia_da_proposta_vai_para_as_notas_da_ficha():
    def nota(n): return divergencia({'campo': 'raiz', 'nota': n})
    assert nota('DIVERGENTE: a cidade A diz sim; a B, não.') == 'DIVERGENTE: raiz — a cidade A diz sim; a B, não.'
    assert nota('DIVERGENTE: raiz — A contra B') == 'DIVERGENTE: raiz — A contra B'
    assert nota('DIVERGENTE: raiz: A contra B') == 'DIVERGENTE: raiz — A contra B'
    assert nota('Conta refeita. DIVERGENTE: A contra B') == 'DIVERGENTE: raiz — A contra B'
    assert nota('sem briga') is None and nota(None) is None


def test_o_que_foi_procurado_e_nao_achado_ganha_data_e_fecha_a_lacuna():
    cheio = {'valor': 'media', 'citacoes': CIT, 'confianca': 'uma_fonte'}
    f = {'poda': dict(VAZIO), 'rega': dict(cheio), 'raiz': {**VAZIO, 'procurado_em': '2027-02-01'}}
    assert marcar_procurados(f, ['poda', 'rega', 'raiz', 'foto', 'sob_fiacao'], '2026-12-28') == ['poda', 'sob_fiacao']
    assert f['poda'] == {**VAZIO, 'procurado_em': '2026-12-28'}
    assert f['rega'] == cheio  # tem valor: nada a marcar
    assert f['raiz']['procurado_em'] == '2027-02-01'  # a busca mais nova vale
    assert 'foto' not in f


def test_procurados_do_lote_junta_o_nao_achado_e_o_recusado():
    d = {'nao_achado': [{'slug': 'ipe', 'campos': ['poda']}, {'campos': [], 'onde': 'documento fora do ar'}],
         'propostas': [{'slug': 'ipe', 'campo': 'rega', 'revisao': 'recusada'}, {'slug': 'ipe', 'campo': 'luz', 'revisao': 'aprovada'}]}
    assert procurados(d) == {'ipe': ['poda', 'rega']}
