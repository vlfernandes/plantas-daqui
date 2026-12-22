import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { caixaMunicipio, projetar } from '../src/lib/mapa';

const fx = JSON.parse(readFileSync(new URL('./fixtures/projecao.json', import.meta.url), 'utf-8'));

describe('projetar', () => {
  it('coincide com o Python (diferença < 0,01)', () => {
    expect(fx.pontos).toHaveLength(5);
    for (const p of fx.pontos) {
      const [x, y] = projetar(p.lon, p.lat, fx.projecao);
      expect(Math.abs(x - p.x)).toBeLessThan(0.01);
      expect(Math.abs(y - p.y)).toBeLessThan(0.01);
    }
  });
});

describe('caixaMunicipio', () => {
  it('centra o viewBox no município', () => {
    for (const p of fx.pontos) {
      const [x, y] = projetar(p.lon, p.lat, fx.projecao);
      const [bx, by, bw, bh] = caixaMunicipio(p, fx.projecao).split(' ').map(Number);
      expect(bx + bw / 2).toBeCloseTo(x, 1);
      expect(by + bh / 2).toBeCloseTo(y, 1);
      expect(bw).toBeCloseTo(bh, 6);
    }
  });
  it('meia largura = raio em unidades projetadas', () => {
    const p = fx.pontos[0];
    const [, , w] = caixaMunicipio(p, fx.projecao, 111.32).split(' ').map(Number);
    expect(w / 2).toBeCloseTo(fx.projecao.k, 3);
  });
});

describe('Mapa.astro', () => {
  const fonte = readFileSync(new URL('../src/components/Mapa.astro', import.meta.url), 'utf-8');
  it('o contorno do Brasil não pega toque nem clique (quem pega são os estados por baixo)', () => {
    const bloco = /\n  \.contorno \{([^}]*)\}/.exec(fonte)?.[1] ?? '';
    expect(bloco).toMatch(/pointer-events:\s*none/);
  });
});
