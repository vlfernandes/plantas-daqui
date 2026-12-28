"""Guarda uma cópia de cada fonte numa pasta PRIVADA, fora do repositório (muitas têm direitos autorais).

Uso: PYTHONPATH=. python scripts/guardar_fontes.py [--pasta ../plantas-daqui-acervo] [--ids a b] [--minutos 10] [--de-novo]

Só fontes citadas em ficha ou nas regras, uma vez cada; pode parar e continuar. Respeita robots.txt e recusa de
site, sem tentar outro caminho. A impressão digital (sha256) e o dia vão para curadoria/acervo.json, que é
versionado: comparando com o arquivo guardado, dá para saber se o documento mudou. Cópia antiga não é apagada.
Fonte que não deixou guardar fica no mesmo índice, com o motivo (`sem_copia`).
"""
import argparse, collections, concurrent.futures as cf, datetime as dt, hashlib, json, re, sys, threading, time
from pathlib import Path
from urllib.parse import urlsplit
from urllib.robotparser import RobotFileParser

import httpx

from nativas.exportar import FONTES_REGRAS
from nativas.ficha import Ficha, carregar_fontes

RAIZ = Path(__file__).resolve().parent.parent
INDICE = RAIZ / 'curadoria' / 'acervo.json'
AGENTE = 'plantasdaqui-acervo/1.0'
MAXIMO = 200 * 2**20
VAZIA = 2000  # página menor que isto é só a casca (o texto vem por script): não é cópia
TIPOS = {b'%PDF': 'pdf', b'PK\x03\x04': 'zip'}
trava = threading.Lock()


def registrar(indice: dict, pasta: Path, id_: str, dados: bytes, dia: str, tipo: str) -> None:
    sha = hashlib.sha256(dados).hexdigest()
    nome = f'{id_}/{dia}-{sha[:8]}.{tipo}'
    destino = pasta / nome
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_bytes(dados)
    with trava:
        indice[id_] = {'guardada_em': dia, 'sha256': sha, 'bytes': len(dados), 'arquivo': nome}


def destino_doi(url: str) -> str:
    """doi.org só encaminha: o site que conta (robots.txt, recusa) é o da editora."""
    try:
        r = httpx.head(url, headers={'User-Agent': AGENTE}, timeout=20)
        return r.headers.get('location', url) if r.is_redirect else url
    except httpx.HTTPError:
        return url


def baixar(cliente: httpx.Client, url: str, fim: float) -> bytes | None:
    """O arquivo, ou None se o tempo acabou no meio (fica para a próxima vez)."""
    with cliente.stream('GET', url) as r:
        r.raise_for_status()
        dados = bytearray()
        for parte in r.iter_bytes():
            dados += parte
            if time.time() > fim:
                return None
            if len(dados) > MAXIMO:
                raise ValueError('maior que o limite')
    return bytes(dados)


def do_site(host: str, fontes: list, urls: dict, indice: dict, pasta: Path, fim: float) -> None:
    """Um site por vez, uma página por segundo; duas recusas seguidas e o site fica para outro dia."""
    def falhou(id_: str, motivo: str) -> None:
        with trava:
            if 'sha256' not in indice.get(id_, {}):  # a cópia antiga vale mais que a falha de hoje
                indice[id_] = {'tentada_em': dt.date.today().isoformat(), 'sem_copia': motivo}

    with httpx.Client(headers={'User-Agent': AGENTE}, follow_redirects=True, timeout=30) as c:
        robos = RobotFileParser()
        try:
            r = c.get(f'{urlsplit(urls[fontes[0].id]).scheme}://{host}/robots.txt')
            robos.parse(r.text.splitlines() if r.status_code == 200 else [])
        except httpx.HTTPError as e:
            for f in fontes:
                falhou(f.id, f'site não respondeu: {type(e).__name__}')
            return
        seguidas = 0
        for n, f in enumerate(fontes):
            if time.time() > fim:
                return
            if not robos.can_fetch(AGENTE, urls[f.id]):
                falhou(f.id, 'robots.txt não permite')
                continue
            try:
                dados = baixar(c, urls[f.id], fim)
                if dados is None:
                    return
                tipo = next((t for m, t in TIPOS.items() if dados.startswith(m)), 'html')
                if tipo == 'html' and len(dados) < VAZIA:
                    falhou(f.id, 'página sem texto (depende de script)')
                    continue
                registrar(indice, pasta, f.id, dados, dt.date.today().isoformat(), tipo)
                seguidas = 0
            except (httpx.HTTPError, ValueError) as e:
                falhou(f.id, f'HTTP {e.response.status_code}' if isinstance(e, httpx.HTTPStatusError) else type(e).__name__)
                seguidas += 1
                if seguidas == 2:
                    for resto in fontes[n + 1:]:
                        falhou(resto.id, 'o site recusou ou não respondeu')
                    return
            time.sleep(1)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--pasta', type=Path, default=RAIZ.parent / 'plantas-daqui-acervo')
    ap.add_argument('--ids', nargs='*')
    ap.add_argument('--minutos', type=float, default=10)
    ap.add_argument('--de-novo', action='store_true', help='baixa outra vez o que já foi guardado')
    ap.add_argument('--repetir', action='store_true', help='tenta outra vez as que não abriram')
    ap.add_argument('--biblioteca', type=Path, help='aproveita os PDFs <id>.pdf desta pasta, com a data do arquivo')
    a = ap.parse_args()
    pasta = a.pasta.resolve()
    if pasta.is_relative_to(RAIZ):
        sys.exit('a pasta tem de ficar fora do repositório, que é público')
    pasta.mkdir(parents=True, exist_ok=True)
    registro = carregar_fontes(RAIZ / 'curadoria' / 'fontes.yaml')
    indice = json.loads(INDICE.read_text()) if INDICE.exists() else {}
    for p in sorted(pasta.glob('*/*-*.*')):  # rodada interrompida: o que já foi baixado entra no índice
        if p.parent.name in registro and p.parent.name not in indice:
            dados = p.read_bytes()
            indice[p.parent.name] = {'guardada_em': p.name[:10], 'sha256': hashlib.sha256(dados).hexdigest(),
                                     'bytes': len(dados), 'arquivo': f'{p.parent.name}/{p.name}'}
    if a.biblioteca:
        for p in sorted(a.biblioteca.glob('*.pdf')):
            if p.stem in registro and p.stem not in indice:
                registrar(indice, pasta, p.stem, p.read_bytes(), dt.date.fromtimestamp(p.stat().st_mtime).isoformat(), 'pdf')
    citadas = set(FONTES_REGRAS)
    for arq in (RAIZ / 'curadoria' / 'fichas').glob('*.json'):
        citadas |= {c.fonte_id for c in Ficha.model_validate_json(arq.read_text()).citacoes()}
    por_site = collections.defaultdict(list)
    querer = [i for i in sorted(a.ids or citadas)
              if i not in indice or a.de_novo or ((a.repetir or a.ids) and 'sem_copia' in indice[i])]
    dois = [i for i in querer if urlsplit(registro[i].url).netloc == 'doi.org']
    with cf.ThreadPoolExecutor(4) as ex:
        urls = {i: registro[i].url for i in querer} | dict(zip(dois, ex.map(lambda i: destino_doi(registro[i].url), dois)))
    for i in querer:
        if re.match(r'https?://', urls[i]):
            por_site[urlsplit(urls[i]).netloc].append(registro[i])
    fim = time.time() + a.minutos * 60
    with cf.ThreadPoolExecutor(12) as ex:
        for t in [ex.submit(do_site, h, fs, urls, indice, pasta, fim) for h, fs in por_site.items()]:
            t.result()
    INDICE.write_text(json.dumps(dict(sorted(indice.items())), ensure_ascii=False, indent=0) + '\n')
    falhas = [x['sem_copia'] for x in indice.values() if 'sem_copia' in x]
    tem = sum('sha256' in indice.get(i, {}) for i in citadas)
    print(f'{tem} de {len(citadas)} fontes citadas guardadas · {sum(x.get("bytes", 0) for x in indice.values()) / 2**20:.0f} MB · '
          f'{len(falhas)} não abriram · {collections.Counter(falhas).most_common(5)}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
