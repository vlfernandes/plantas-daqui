"""Propostas de curadoria/completar/<lote>.json → fichas. Só entra o que o revisor aprovou ou corrigiu.
"retirar" esvazia um campo, também só com o "confere": true do revisor.
O que está em "nao_achado", ou foi recusado, e segue vazio na ficha ganha a data de hoje em `procurado_em`.
Uso: PYTHONPATH=. python scripts/aplicar_completar.py [--conferir] <lote> [<lote> …]
--conferir só valida o formato e as fontes, sem gravar nada."""
import datetime as dt, json, re, sys
from pathlib import Path

import yaml
from nativas.ficha import Campo, Ficha

RAIZ = Path('curadoria')
ENTRA = {'aprovada', 'corrigida'}
CAMPOS = {n for n, i in Ficha.model_fields.items() if isinstance(i.annotation, type) and issubclass(i.annotation, Campo)}


def fontes() -> dict[str, str]:
    r = {}
    for p in [RAIZ / 'fontes.yaml', *sorted((RAIZ / 'fontes.d').glob('*.yaml'))]:
        for x in yaml.safe_load(p.read_text()) or []:
            r[x['id']] = x['url']
    return r


def aplicar(f: dict, p: dict, substituir: bool = False) -> str | None:
    """Põe a proposta na ficha; devolve o motivo se não couber."""
    c = p['campo']
    if c == 'foto':
        if any(x['url'] == p['valor']['url'] for x in f['fotos']):
            return 'foto repetida'
        f['fotos'].append(p['valor'])
        return None
    if c == 'alerta_novo':
        a = f.setdefault('alertas', {'valor': None, 'citacoes': [], 'confianca': 'sem_dados'})
        if any(x['texto'] == p['valor']['texto'] for x in a['valor'] or []):
            return 'alerta repetido'
        a['valor'] = [*(a['valor'] or []), p['valor']]
        a['citacoes'] = [*a['citacoes'], *[x for x in p['citacoes'] if x not in a['citacoes']]]
        if a['confianca'] == 'sem_dados':
            a['confianca'] = 'uma_fonte'
        return None
    if (f.get(c) or {}).get('valor') not in (None, []) and not substituir:
        return 'campo já tinha valor'
    f[c] = {'valor': p['valor'], 'citacoes': p['citacoes'], 'confianca': p['confianca']}
    return None


def retirar(f: dict, campo: str) -> str | None:
    """Esvazia um campo da ficha; devolve o motivo se não havia valor."""
    if (f.get(campo) or {}).get('valor') in (None, []):
        return 'nada para retirar'
    f[campo] = {'valor': None, 'citacoes': [], 'confianca': 'sem_dados'}
    return None


def procurados(d: dict) -> dict[str, list[str]]:
    """Por ficha, os campos que o lote procurou e que não deram em valor."""
    r: dict[str, list[str]] = {}
    for x in d.get('nao_achado', []):
        r.setdefault(x.get('slug'), []).extend(x.get('campos') or [])
    for p in d.get('propostas', []):
        if p.get('revisao') == 'recusada':
            r.setdefault(p['slug'], []).append(p['campo'])
    r.pop(None, None)
    return r


def marcar_procurados(f: dict, campos: list[str], dia: str) -> list[str]:
    """Anota o dia da busca nos campos que seguem vazios; devolve os que mudaram."""
    mudou = []
    for c in dict.fromkeys(campos):
        atual = f.get(c) or {'valor': None, 'citacoes': [], 'confianca': 'sem_dados'}
        if c in CAMPOS and atual['confianca'] == 'sem_dados' and (atual.get('procurado_em') or '') < dia:
            f[c] = {**atual, 'procurado_em': dia}
            mudou.append(c)
    return mudou


def divergencia(p: dict) -> str | None:
    """O trecho DIVERGENTE da nota, no formato que a parte 2 do REGRAS.md pede em `revisao_notas`."""
    _, tem, resto = (p.get('nota') or '').partition('DIVERGENTE')
    if not tem:
        return None
    return f"DIVERGENTE: {p['campo']} — {re.sub(rf'^[:\s]*({p['campo']}\s*[—:]\s*)?', '', resto)}"


def main(lotes: list[str], gravar: bool) -> int:
    registradas = fontes()
    urls = {u: i for i, u in registradas.items()}
    erros, feitas = [], 0
    for lote in lotes:
        d = json.loads((RAIZ / 'completar' / f'{lote}.json').read_text())
        arq = RAIZ / 'completar' / f'{lote}-fontes.yaml'
        novas = (yaml.safe_load(arq.read_text()) or []) if arq.exists() else []
        for x in novas:
            if faltam := {'id', 'titulo', 'autor', 'url', 'licenca', 'lida_em'} - set(x):
                erros.append(f"{lote}: fonte {x.get('id')} sem {', '.join(sorted(faltam))}")
            elif x['id'] in registradas and registradas[x['id']] != x['url']:
                erros.append(f"{lote}: id {x['id']} já existe com outra URL")
            elif urls.get(x['url'], x['id']) != x['id']:
                erros.append(f"{lote}: a URL de {x['id']} já é a fonte {urls[x['url']]}")
        validas = set(registradas) | {x.get('id') for x in novas}
        por_ficha: dict[str, list[dict]] = {}
        # erro em ficha publicada, com a correção escrita e conferida pelo revisor, troca o valor
        trocas = [{**e, 'revisao': 'corrigida', 'substituir': True} for e in d.get('erros_vistos', [])
                  if e.get('confere') is True and e.get('valor') is not None]
        for p in [*d['propostas'], *trocas]:
            onde = f"{lote}: {p['slug']}.{p['campo']}"
            if p.get('revisao') not in (None, 'recusada', *ENTRA):
                erros.append(f'{onde}: revisao inválida')
            if gravar and 'revisao' not in p:
                erros.append(f'{onde}: sem revisão')
            if p.get('revisao') == 'recusada':
                continue
            if fora := [c['fonte_id'] for c in p.get('citacoes', []) if c['fonte_id'] not in validas]:
                erros.append(f"{onde}: fonte não registrada {', '.join(fora)}")
            por_ficha.setdefault(p['slug'], []).append(p)
        for r in d.get('retirar', []):
            if gravar and 'confere' not in r:
                erros.append(f"{lote}: {r['slug']}.{r['campo']}: retirada sem revisão")
            if r.get('confere') is not False:
                por_ficha.setdefault(r['slug'], []).append({**r, 'retirar': True})
        usadas, prontas, vazios = set(), {}, procurados(d)
        for slug in dict.fromkeys([*por_ficha, *vazios]):
            ps = por_ficha.get(slug, [])
            arq_f = RAIZ / 'fichas' / f'{slug}.json'
            if not arq_f.exists():
                erros.append(f'{lote}: ficha {slug} não existe')
                continue
            cru = arq_f.read_text()
            f = json.loads(cru)
            mudou, brigas = [], []
            for p in ps:
                if motivo := retirar(f, p['campo']) if p.get('retirar') else aplicar(f, p, p.get('substituir', False)):
                    erros.append(f"{lote}: {slug}.{p['campo']}: {motivo}")
                    continue
                mudou.append(p['campo'] + (' (retirado)' if p.get('retirar') else ' (corrigido)' if p.get('substituir') else ''))
                usadas |= {c['fonte_id'] for c in p.get('citacoes', [])}
                if briga := divergencia(p):
                    brigas.append(briga)
            hoje = dt.date.today()
            anotou = marcar_procurados(f, vazios.get(slug, []), hoje.isoformat())
            if not mudou and not anotou:
                continue
            if mudou:
                f['revisado_em'] = hoje.isoformat()
                f['revisao_notas'] = f"{f.get('revisao_notas') or ''} | Completar ({hoje:%d/%m/%Y}): {', '.join(mudou)}." + ''.join(f' | {b}' for b in brigas)
            try:
                Ficha.model_validate(f)
            except Exception as e:
                erros.append(f'{lote}: {slug}: {str(e)[:300]}')
                continue
            prontas[arq_f] = json.dumps(f, ensure_ascii=False, indent=2) + ('\n' if cru.endswith('\n') else '')
            feitas += len(mudou)
        if gravar and not erros:
            for a, t in prontas.items():
                a.write_text(t)
            if entram := [x for x in novas if x['id'] in usadas and x['id'] not in registradas]:
                (RAIZ / 'fontes.d' / f'completar-{lote}.yaml').write_text(yaml.safe_dump(entram, allow_unicode=True, sort_keys=False))
                registradas |= {x['id']: x['url'] for x in entram}
                urls |= {x['url']: x['id'] for x in entram}
    print('\n'.join(erros) or 'ok')
    print(f"{feitas} propostas {'aplicadas' if gravar and not erros else 'válidas'}")
    return 1 if erros else 0


if __name__ == '__main__':
    a = sys.argv[1:]
    sys.exit(main([x for x in a if x != '--conferir'], '--conferir' not in a))
