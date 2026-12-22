import { describe, expect, it } from 'vitest';
import { arrastar, LIMIAR_ESTADO, limitar, nivelDaCaixa, zoomNoPonto, type Limites } from '../src/lib/mapaGestos';
import type { Caixa } from '../src/lib/zoom';

const perto = (a: Caixa, b: Caixa, d = 6) => {
  expect(a.x).toBeCloseTo(b.x, d);
  expect(a.y).toBeCloseTo(b.y, d);
  expect(a.w).toBeCloseTo(b.w, d);
  expect(a.h).toBeCloseTo(b.h, d);
};
const centro = (c: Caixa): [number, number] => [c.x + c.w / 2, c.y + c.h / 2];

// Quadro quadrado: o Brasil inteiro é 0 0 800 800; duas "regiões" (caixas de estados).
const lim: Limites = {
  casa: { x: 0, y: 0, w: 800, h: 800 },
  minW: 5,
  regioes: [
    { x: 100, y: 100, w: 300, h: 300 },
    { x: 400, y: 300, w: 300, h: 400 },
  ],
};

describe('limitar', () => {
  it('não mexe numa caixa já dentro dos limites', () => {
    const c = { x: 200, y: 200, w: 100, h: 100 };
    perto(limitar(c, lim), c);
  });

  it('não afasta além do Brasil inteiro: volta para a casa', () => {
    perto(limitar({ x: -500, y: -500, w: 2000, h: 2000 }, lim), lim.casa);
  });

  it('não aproxima além da largura mínima, mantendo o centro e a proporção', () => {
    const c = limitar({ x: 248, y: 249, w: 2, h: 1 }, lim);
    expect(c.w).toBeCloseTo(5);
    expect(c.h).toBeCloseTo(2.5);
    expect(centro(c)[0]).toBeCloseTo(249);
    expect(centro(c)[1]).toBeCloseTo(249.5);
  });

  it('o centro do quadro fica sobre alguma região (o Brasil nunca some)', () => {
    // centro no mar a nordeste (750, 50): vai para o ponto mais perto das regiões
    const c = limitar({ x: 740, y: 40, w: 20, h: 20 }, lim);
    expect(centro(c)[0]).toBeCloseTo(700);
    expect(centro(c)[1]).toBeCloseTo(300);
    // entre as duas regiões, escolhe a mais perto
    const d = limitar({ x: 90, y: 440, w: 20, h: 20 }, lim);
    expect(centro(d)).toEqual([100, 400]);
  });

  it('afastado, o quadro também não passa da casa', () => {
    const c = limitar({ x: 500, y: 0, w: 600, h: 600 }, lim);
    expect(c.x + c.w).toBeLessThanOrEqual(800 + 1e-9);
    expect(c.w).toBeCloseTo(600);
  });

  it('é idempotente', () => {
    for (const c of [
      { x: 740, y: 40, w: 20, h: 20 },
      { x: 500, y: 0, w: 600, h: 600 },
      { x: -10, y: 900, w: 3, h: 3 },
    ]) {
      const a = limitar(c, lim);
      perto(limitar(a, lim), a);
    }
  });
});

describe('zoomNoPonto', () => {
  const c: Caixa = { x: 200, y: 200, w: 200, h: 200 };

  it('o ponto sob o cursor fica parado', () => {
    const z = zoomNoPonto(c, 2, 0.25, 0.75, lim);
    // ponto do mapa em (0,25; 0,75) do quadro: (250, 350)
    expect(z.w).toBeCloseTo(100);
    expect(z.x + 0.25 * z.w).toBeCloseTo(250);
    expect(z.y + 0.75 * z.h).toBeCloseTo(350);
  });

  it('fator 1 não muda nada', () => {
    perto(zoomNoPonto(c, 1, 0.3, 0.6, lim), c);
  });

  it('afastar (fator < 1) aumenta a caixa', () => {
    expect(zoomNoPonto(c, 0.5, 0.5, 0.5, lim).w).toBeCloseTo(400);
  });

  it('não passa dos limites', () => {
    expect(zoomNoPonto(c, 1e6, 0.5, 0.5, lim).w).toBeCloseTo(lim.minW);
    perto(zoomNoPonto(c, 1e-6, 0.5, 0.5, lim), lim.casa);
  });

  it('no limite da aproximação, o ponto sob o cursor continua parado', () => {
    const perto5 = { x: 248, y: 248, w: 6, h: 6 };
    const z = zoomNoPonto(perto5, 10, 0.1, 0.9, lim);
    expect(z.w).toBeCloseTo(5);
    expect(z.x + 0.1 * z.w).toBeCloseTo(248 + 0.6);
    expect(z.y + 0.9 * z.h).toBeCloseTo(248 + 5.4);
  });
});

describe('arrastar', () => {
  const c: Caixa = { x: 200, y: 200, w: 100, h: 100 };

  it('dx positivo (dedo para a direita) move a caixa para a esquerda', () => {
    const a = arrastar(c, 0.1, 0, lim);
    expect(a.x).toBeCloseTo(190);
    expect(a.y).toBeCloseTo(200);
    const b = arrastar(c, 0, -0.2, lim);
    expect(b.y).toBeCloseTo(220);
  });

  it('trava nos limites', () => {
    const a = arrastar(c, 50, 50, lim); // muito para a direita e para baixo: a caixa iria a noroeste
    const [cx, cy] = centro(a);
    expect(cx).toBeCloseTo(100);
    expect(cy).toBeCloseTo(100);
    expect(a.w).toBeCloseTo(100);
  });
});

describe('nivelDaCaixa', () => {
  it('Brasil inteiro é nível brasil; um estado é nível estado', () => {
    expect(nivelDaCaixa({ x: 0, y: 0, w: 800, h: 800 })).toBe('brasil');
    expect(nivelDaCaixa({ x: -400, y: 0, w: 1600, h: 800 })).toBe('brasil');
    expect(nivelDaCaixa({ x: 413, y: 505, w: 190, h: 190 })).toBe('estado');
  });
  it('vale a menor dimensão (quadro baixo e largo do celular)', () => {
    expect(nivelDaCaixa({ x: 0, y: 0, w: 900, h: LIMIAR_ESTADO })).toBe('estado');
    expect(nivelDaCaixa({ x: 0, y: 0, w: 900, h: LIMIAR_ESTADO + 1 })).toBe('brasil');
  });
});
