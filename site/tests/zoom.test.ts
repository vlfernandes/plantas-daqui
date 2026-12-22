import { describe, expect, it } from 'vitest';
import {
  ajustarAspecto,
  escreverCaixa,
  interpolarCaixa,
  lerCaixa,
  centralizarEm,
  pontoNaTela,
  posicionar,
  suavizar,
  type Caixa,
} from '../src/lib/zoom';

const perto = (a: Caixa, b: Caixa, d = 6) => {
  expect(a.x).toBeCloseTo(b.x, d);
  expect(a.y).toBeCloseTo(b.y, d);
  expect(a.w).toBeCloseTo(b.w, d);
  expect(a.h).toBeCloseTo(b.h, d);
};

describe('lerCaixa / escreverCaixa', () => {
  it('ida e volta do texto do viewBox', () => {
    expect(lerCaixa('0 0 800 800')).toEqual({ x: 0, y: 0, w: 800, h: 800 });
    expect(lerCaixa(' 1.5,2  3 4 ')).toEqual({ x: 1.5, y: 2, w: 3, h: 4 });
    expect(escreverCaixa({ x: 1.23456, y: -2, w: 10, h: 10.00004 })).toBe('1.235 -2 10 10');
  });
  it('texto inválido lança erro', () => {
    expect(() => lerCaixa('0 0 800')).toThrow();
    expect(() => lerCaixa('a b c d')).toThrow();
  });
});

describe('ajustarAspecto', () => {
  it('alarga a caixa quadrada para um quadro largo, mantendo o centro', () => {
    perto(ajustarAspecto({ x: 0, y: 0, w: 800, h: 800 }, 2), { x: -400, y: 0, w: 1600, h: 800 });
  });
  it('alonga para um quadro alto', () => {
    perto(ajustarAspecto({ x: 0, y: 0, w: 800, h: 800 }, 0.5), { x: 0, y: -400, w: 800, h: 1600 });
  });
  it('alinha no topo como preserveAspectRatio xMidYMin (sobra embaixo)', () => {
    perto(ajustarAspecto({ x: 0, y: 0, w: 800, h: 800 }, 0.5, 0), { x: 0, y: 0, w: 800, h: 1600 });
    perto(ajustarAspecto({ x: 0, y: 0, w: 800, h: 800 }, 2, 0), { x: -400, y: 0, w: 1600, h: 800 });
  });
  it('nunca encolhe: o conteúdo original continua inteiro', () => {
    const c = ajustarAspecto({ x: 10, y: 10, w: 100, h: 50 }, 1);
    expect(c.w).toBe(100);
    expect(c.h).toBe(100);
  });
});

describe('posicionar', () => {
  it('põe o ponto na fração pedida do quadro', () => {
    const c = posicionar({ x: 0, y: 0, w: 20, h: 40 }, [100, 200], 0.5, 0.4);
    perto(c, { x: 90, y: 184, w: 20, h: 40 });
  });
});

describe('interpolarCaixa', () => {
  const a: Caixa = { x: 0, y: 0, w: 800, h: 800 };
  const b: Caixa = { x: 500, y: 600, w: 20, h: 20 };

  it('começa em a e termina em b', () => {
    perto(interpolarCaixa(a, b, 0), a);
    perto(interpolarCaixa(a, b, 1), b);
  });
  it('a largura muda em escala geométrica (o zoom parece constante)', () => {
    expect(interpolarCaixa(a, b, 0.5).w).toBeCloseTo(Math.sqrt(800 * 20), 6);
    expect(interpolarCaixa(a, b, 0.5).h).toBeCloseTo(Math.sqrt(800 * 20), 6);
  });
  it('aproxima em torno de um ponto fixo: ele fica no mesmo lugar do quadro', () => {
    // ponto fixo da semelhança a → b
    const r = b.w / a.w;
    const fx = (b.x - a.x * r) / (1 - r);
    const fy = (b.y - a.y * r) / (1 - r);
    const rel = (c: Caixa) => [(fx - c.x) / c.w, (fy - c.y) / c.h];
    for (const t of [0, 0.2, 0.5, 0.8, 1]) {
      const [u, v] = rel(interpolarCaixa(a, b, t));
      expect(u).toBeCloseTo(rel(a)[0], 6);
      expect(v).toBeCloseTo(rel(a)[1], 6);
    }
  });
  it('com a mesma largura vira um deslize linear', () => {
    perto(interpolarCaixa({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: -20, w: 10, h: 10 }, 0.25), {
      x: 2.5,
      y: -5,
      w: 10,
      h: 10,
    });
  });
  it('limita t a [0, 1]', () => {
    perto(interpolarCaixa(a, b, -1), a);
    perto(interpolarCaixa(a, b, 2), b);
  });
});

describe('suavizar', () => {
  it('vai de 0 a 1, simétrica, mais lenta nas pontas', () => {
    expect(suavizar(0)).toBe(0);
    expect(suavizar(1)).toBe(1);
    expect(suavizar(0.5)).toBeCloseTo(0.5, 9);
    expect(suavizar(0.1)).toBeLessThan(0.1);
    expect(suavizar(0.9)).toBeGreaterThan(0.9);
  });
});

describe('pontoNaTela', () => {
  it('converte um ponto do mapa em pixels do quadro', () => {
    const c: Caixa = { x: 100, y: 200, w: 50, h: 100 };
    expect(pontoNaTela(c, [125, 250], { w: 400, h: 800 })).toEqual([200, 400]);
    expect(pontoNaTela(c, [100, 200], { w: 400, h: 800 })).toEqual([0, 0]);
  });
});

describe('centralizarEm', () => {
  it('ajusta a caixa ao quadro com folga e mantém o centro', () => {
    const c = centralizarEm({ x: 0, y: 0, w: 100, h: 50 }, 1, 0.1);
    expect(c.w).toBeCloseTo(120);
    expect(c.h).toBeCloseTo(120);
    expect(c.x + c.w / 2).toBeCloseTo(50);
    expect(c.y + c.h / 2).toBeCloseTo(25);
  });
});
