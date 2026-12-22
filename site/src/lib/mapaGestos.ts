// Gestos do mapa do início (roda, pinça, arrasto, botões): funções puras sobre caixas de viewBox.
// Testadas em tests/mapaGestos.test.ts. Pontos do quadro em frações (0 a 1), não em pixels.
import type { Caixa } from './zoom';

export type Limites = {
  /** O Brasil inteiro no quadro (a caixa mais afastada, na proporção do quadro). */
  casa: Caixa;
  /** Largura mínima da caixa, em unidades do mapa (~25 km). */
  minW: number;
  /** Caixas dos estados: o centro do quadro fica sempre sobre uma delas, e o Brasil nunca some. */
  regioes: Caixa[];
};

/** Abaixo desta menor dimensão (unidades do mapa; o Brasil tem 800) o mapa mostra os municípios. */
export const LIMIAR_ESTADO = 400;

export function nivelDaCaixa(c: Caixa): 'brasil' | 'estado' {
  return Math.min(c.w, c.h) <= LIMIAR_ESTADO ? 'estado' : 'brasil';
}

const entre = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Leva a caixa para dentro dos limites, mantendo a proporção: largura entre `minW` e a casa; o quadro
 * inteiro dentro da casa; o centro sobre a região mais próxima. Idempotente.
 */
export function limitar(c: Caixa, lim: Limites): Caixa {
  const { casa } = lim;
  const aspecto = c.w / c.h;
  const w = entre(c.w, Math.min(lim.minW, casa.w), casa.w);
  const h = w / aspecto;
  const cx = c.x + c.w / 2;
  const cy = c.y + c.h / 2;

  // onde o centro pode ficar com o quadro inteiro dentro da casa
  const meio = (lo: number, hi: number): [number, number] => (lo <= hi ? [lo, hi] : [(lo + hi) / 2, (lo + hi) / 2]);
  const [bx0, bx1] = meio(casa.x + w / 2, casa.x + casa.w - w / 2);
  const [by0, by1] = meio(casa.y + h / 2, casa.y + casa.h - h / 2);

  let melhor: [number, number] = [entre(cx, bx0, bx1), entre(cy, by0, by1)];
  let dist = Infinity;
  for (const r of lim.regioes) {
    const x0 = Math.max(r.x, bx0);
    const x1 = Math.min(r.x + r.w, bx1);
    const y0 = Math.max(r.y, by0);
    const y1 = Math.min(r.y + r.h, by1);
    if (x0 > x1 || y0 > y1) continue;
    const p: [number, number] = [entre(cx, x0, x1), entre(cy, y0, y1)];
    const d = Math.hypot(p[0] - cx, p[1] - cy);
    if (d < dist) {
      dist = d;
      melhor = p;
    }
  }
  return { x: melhor[0] - w / 2, y: melhor[1] - h / 2, w, h };
}

/** Aproxima (fator > 1) ou afasta (fator < 1) mantendo parado o ponto do mapa em (px, py) do quadro. */
export function zoomNoPonto(c: Caixa, fator: number, px: number, py: number, lim: Limites): Caixa {
  const w = entre(c.w / fator, Math.min(lim.minW, lim.casa.w), lim.casa.w);
  const h = w * (c.h / c.w);
  const ax = c.x + px * c.w;
  const ay = c.y + py * c.h;
  return limitar({ x: ax - px * w, y: ay - py * h, w, h }, lim);
}

/** Move o mapa junto com o dedo/mouse: (dx, dy) em frações do quadro; a caixa anda ao contrário. */
export function arrastar(c: Caixa, dx: number, dy: number, lim: Limites): Caixa {
  return limitar({ x: c.x - dx * c.w, y: c.y - dy * c.h, w: c.w, h: c.h }, lim);
}
