import importlib.util
import time
from pathlib import Path

import httpx

_spec = importlib.util.spec_from_file_location('guardar_fontes', Path(__file__).parent.parent / 'scripts' / 'guardar_fontes.py')
g = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(g)

META = '<html><head><meta name="citation_pdf_url" content="https://revista.br/article/download/1/2?a=1&amp;b=2"></head><body>Resumo.</body></html>'


def test_pagina_de_entrada_aponta_para_o_pdf_da_revista():
    assert g.documento_da_entrada(META, 'https://revista.br/article/view/1') == 'https://revista.br/article/download/1/2?a=1&b=2'


def test_artigo_inteiro_na_pagina_nao_e_entrada():
    inteiro = META.replace('Resumo.', 'palavra ' * 3000)
    assert g.documento_da_entrada(inteiro, 'https://revista.br/article/view/1') is None


def test_repositorio_sem_meta_usa_o_pdf_do_proprio_repositorio():
    h = '<a href="https://outro.br/bitstream/9/9/alheio.pdf">x</a><a href="/bitstream/1/2/video.mp4">v</a><a href="/bitstream/1/2/tese.pdf">t</a>'
    assert g.documento_da_entrada(h, 'https://rep.br/handle/1/2') == 'https://rep.br/bitstream/1/2/tese.pdf'
    assert g.documento_da_entrada(h, 'https://rep.br/pagina-comum') is None


def _cliente(robos: str, corpo: bytes):
    def responde(req):
        return httpx.Response(200, text=robos) if req.url.path == '/robots.txt' else httpx.Response(200, content=corpo)
    return httpx.Client(transport=httpx.MockTransport(responde))


def test_so_baixa_o_documento_se_o_robots_deixar_e_se_for_pdf():
    fim, url = time.time() + 60, 'https://revista.br/article/view/1'
    assert g.pegar_documento(_cliente('', b'%PDF-1.4 texto'), META, url, fim) == b'%PDF-1.4 texto'
    assert g.pegar_documento(_cliente('User-agent: *\nDisallow: /article/download', b'%PDF-1.4'), META, url, fim) is None
    assert g.pegar_documento(_cliente('', b'<html>entre com a senha</html>'), META, url, fim) is None


def test_pagina_de_bloqueio_ou_vazia_nao_e_copia():
    script = '<script>' + 'x' * 5000 + '</script>'
    assert g.so_casca(f'<html>{script}<body>Redirecting</body></html>')
    assert g.so_casca(f'<html>{script}<body>Cookies must be enabled. Enable cookies for pubmed.ncbi.nlm.nih.gov and reload this page to continue, please.</body></html>')
    assert g.so_casca(f'<html>{script}<body>{"Checking your browser before accessing the site. " * 5}</body></html>')
    assert not g.so_casca('<html><body>Oxalis articulata is a weed species, especially in gardens. ' + 'Leaves with three leaflets. ' * 6 + '</body></html>')
    assert not g.so_casca('<html><body>' + 'texto do artigo ' * 100 + ' captcha</body></html>')
