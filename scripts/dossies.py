"""Dossiê por planta para completar fichas: o que falta, o que já foi anotado e os trechos da biblioteca que
citam a espécie (nome aceito e sinônimos). Uso: PYTHONPATH=. python scripts/dossies.py <biblioteca> <saída>"""
import json, re, sys
from pathlib import Path
from nativas.flora import load_synonyms

CAMPOS = ['luz', 'rega', 'rega_quando', 'porte_m', 'suporte', 'crescimento', 'calcada', 'sob_fiacao', 'raiz', 'vaso_ou_chao', 'solo',
          'poda', 'propagacao', 'floracao_meses', 'frutificacao_meses', 'frutifera', 'pets', 'abelhas', 'aves', 'borboletas']
SO_LENHOSA = {'calcada', 'sob_fiacao', 'raiz'}


def falta(f: dict) -> list[str]:
    r = []
    for k in CAMPOS:
        if k in SO_LENHOSA and f['tipo'] not in ('arvore', 'palmeira') or k == 'suporte' and f['tipo'] != 'trepadeira':
            continue
        if (f.get(k) or {}).get('valor') in (None, []):
            r.append(k)
    return r


def binomio(nome) -> str | None:
    m = re.match(r'([A-Z][a-z-]+) ([a-z-]{3,})', str(nome))
    return f'{m[1]} {m[2]}' if m else None


def main(bib: Path, saida: Path):
    saida.mkdir(parents=True, exist_ok=True)
    textos = {}
    for p in sorted(bib.glob('*.txt')):
        partes = re.split(r'=== página (\d+) ===', p.read_text(errors='ignore'))
        textos[p.stem] = [(int(partes[i]), re.sub(r'\s+', ' ', partes[i + 1])) for i in range(1, len(partes) - 1, 2)]
    fichas = {p.stem: json.loads(p.read_text()) for p in Path('curadoria/fichas').glob('*.json')}
    sin = load_synonyms('data/raw/flora')
    dono: dict[str, set[str]] = {}
    nomes = {}
    for s, f in fichas.items():
        ns = {b for n in [f['nome'], *sin.get(f['especie_id'], [])] if (b := binomio(n))}
        nomes[s] = sorted(ns)
        for n in ns:
            dono.setdefault(n.lower(), set()).add(s)
    achados: dict[str, list[tuple[str, int, str]]] = {s: [] for s in fichas}
    padrao = re.compile(r'\b([A-Z][a-z-]+) ([a-z-]{3,})')
    for livro, pags in textos.items():
        for n, t in pags:
            for m in padrao.finditer(t):
                for s in dono.get(m[0].lower(), ()):
                    l = achados[s]
                    if l and l[-1][0] == livro and l[-1][1] == n and m[0] in l[-1][2]:
                        continue
                    if sum(x[0] == livro for x in l) < 6:
                        l.append((livro, n, t[max(0, m.start() - 250):m.end() + 550]))
    for s, f in fichas.items():
        o = [f"# {s}: {f['nome']} ({f['tipo']})", f"Outros nomes científicos: {', '.join(nomes[s])}", f"FALTA: {', '.join(falta(f))}",
             'TEM: ' + json.dumps({k: f[k]['valor'] for k in CAMPOS if (f.get(k) or {}).get('valor') not in (None, [])}, ensure_ascii=False),
             f"Notas: {f.get('revisao_notas') or ''}", '', '## Trechos da biblioteca']
        o += [f'- [{l}, p. {n}] …{t}…' for l, n, t in achados[s]]
        (saida / f'{s}.md').write_text('\n'.join(o))
    print(len(fichas), 'dossiês;', sum(1 for a in achados.values() if a), 'com trecho')


if __name__ == '__main__':
    main(Path(sys.argv[1]), Path(sys.argv[2]))
