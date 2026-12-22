// Caixas de viewBox para a aproximação do mapa do início. Funções puras (testadas em tests/zoom.test.ts).

export type Caixa = { x: number; y: number; w: number; h: number };

export function lerCaixa(texto: string): Caixa {
  const n = texto.trim().split(/[\s,]+/).map(Number);
  if (n.length !== 4 || n.some((v) => !Number.isFinite(v))) throw new Error(`viewBox inválido: ${texto}`);
  return { x: n[0], y: n[1], w: n[2], h: n[3] };
}

const arred = (v: number) => String(Math.round(v * 1000) / 1000);

export function escreverCaixa(c: Caixa): string {
  return `${arred(c.x)} ${arred(c.y)} ${arred(c.w)} ${arred(c.h)}`;
}

/**
 * Aumenta a menor dimensão até a proporção largura/altura do quadro. Na horizontal mantém o
 * centro; na vertical `ay` diz onde fica o conteúdo (0,5 = meio, 0 = topo, como xMidYMin).
 */
export function ajustarAspecto(c: Caixa, aspecto: number, ay = 0.5): Caixa {
  if (!(aspecto > 0)) return { ...c };
  let { w, h } = c;
  if (w / h < aspecto) w = h * aspecto;
  else h = w / aspecto;
  return { x: c.x + (c.w - w) / 2, y: c.y + (c.h - h) * ay, w, h };
}

/** Desloca a caixa para o ponto ficar na fração (fx, fy) do quadro. */
export function posicionar(c: Caixa, ponto: readonly [number, number], fx: number, fy: number): Caixa {
  return { x: ponto[0] - fx * c.w, y: ponto[1] - fy * c.h, w: c.w, h: c.h };
}

/**
 * Caixa intermediária entre a e b (mesma proporção). A largura muda em escala geométrica e
 * a caixa se aproxima em torno do ponto fixo da semelhança a → b — a câmera "mergulha" no
 * destino em vez de deslizar e depois aproximar.
 */
export function interpolarCaixa(a: Caixa, b: Caixa, t: number): Caixa {
  const u = Math.min(1, Math.max(0, t));
  if (u === 0) return { ...a };
  if (u === 1) return { ...b };
  const r = b.w / a.w;
  if (Math.abs(1 - r) < 1e-6) {
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, w: a.w, h: a.h };
  }
  const s = Math.pow(r, u); // escala em relação a a
  const fx = (b.x - a.x * r) / (1 - r);
  const fy = (b.y - a.y * r) / (1 - r);
  return { x: fx + (a.x - fx) * s, y: fy + (a.y - fy) * s, w: a.w * s, h: a.h * s };
}

/** Curva de câmera: acelera e desacelera (cúbica). */
export function suavizar(t: number): number {
  const u = Math.min(1, Math.max(0, t));
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

/** Ponto do mapa → pixels do quadro (o viewBox sempre tem a proporção do quadro, então a escala é direta). */
export function pontoNaTela(
  c: Caixa,
  ponto: readonly [number, number],
  tela: { w: number; h: number },
): [number, number] {
  return [((ponto[0] - c.x) / c.w) * tela.w, ((ponto[1] - c.y) / c.h) * tela.h];
}

/** Caixa com folga (fração de cada lado) e na proporção do quadro, com o mesmo centro. */
export function centralizarEm(c: Caixa, aspecto: number, folga = 0.08): Caixa {
  const w = c.w * (1 + 2 * folga);
  const h = c.h * (1 + 2 * folga);
  return ajustarAspecto({ x: c.x - c.w * folga, y: c.y - c.h * folga, w, h }, aspecto);
}
