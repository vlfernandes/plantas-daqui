import { describe, expect, it } from 'vitest';
import { gerarCurvas } from '../src/lib/curvas';

const numeros = (d: string) => (d.match(/-?\d+/g) ?? []).map(Number);

describe('gerarCurvas', () => {
  const c = gerarCurvas();

  it('é determinística (mesma semente, mesmo desenho)', () => {
    expect(gerarCurvas()).toEqual(c);
    expect(gerarCurvas({ semente: 7 }).finas).not.toBe(c.finas);
  });

  it('gera curvas finas e mestras com comandos SVG válidos', () => {
    for (const d of [c.finas, c.mestras]) {
      expect(d.length).toBeGreaterThan(200);
      expect(d).toMatch(/^M/);
      expect(d).toMatch(/^[MQLZ0-9 \-]+$/);
    }
    expect(c.finas.split('M').length).toBeGreaterThan(c.mestras.split('M').length);
  });

  it('fica dentro da área desenhada', () => {
    const ns = numeros(c.finas + c.mestras);
    expect(Math.min(...ns)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ns)).toBeLessThanOrEqual(Math.max(c.largura, c.altura));
  });

  it('cabe no orçamento do fundo (< 20 KB por página, ~8,5 KB com gzip)', () => {
    expect(c.finas.length + c.mestras.length).toBeLessThan(20_000);
  });
});
