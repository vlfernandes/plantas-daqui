import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { atalhoDaBusca } from '../src/lib/atalhosBusca';
import { CIDADES_PODA, citar, FONTES_PODA } from '../src/lib/poda';

describe('guia de poda', () => {
  it('toda cidade diz calçada e quintal, com fonte que existe', () => {
    for (const c of CIDADES_PODA) {
      expect(c.calcada && c.quintal).toBeTruthy();
      expect(citar(c.citas).length).toBeGreaterThan(0);
    }
    expect(() => citar([['nao-existe', '']])).toThrow();
  });
  it('fontes sem repetição, em https, e nenhuma sobra', () => {
    const pagina = readFileSync('src/pages/poda.astro', 'utf-8');
    const usadas = new Set(CIDADES_PODA.flatMap((c) => c.citas.map(([id]) => id)));
    expect(new Set(FONTES_PODA.map((f) => f.id)).size).toBe(FONTES_PODA.length);
    for (const f of FONTES_PODA) {
      expect(f.url).toMatch(/^https:/);
      expect(usadas.has(f.id) || pagina.includes(`['${f.id}'`), f.id).toBe(true);
    }
  });
  it('a página conta as capitais certo', () => {
    expect(readFileSync('src/pages/poda.astro', 'utf-8')).toContain('em dez capitais');
    expect(CIDADES_PODA).toHaveLength(10);
  });
  it('a busca leva à página', () => {
    for (const t of ['poda', 'podar árvore', 'quando podar']) expect(atalhoDaBusca(t, null)?.caminho).toBe('poda/');
  });
});
