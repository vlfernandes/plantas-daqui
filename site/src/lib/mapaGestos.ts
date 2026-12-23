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

export function nivelDaCaixa(c: Caixa, limiar = LIMIAR_ESTADO): 'brasil' | 'estado' {
  return Math.min(c.w, c.h) <= limiar ? 'estado' : 'brasil';
}

/**
 * Limiar para o estado escolhido: um estado grande (Amazonas, Pará) enquadrado inteiro passa do
 * limiar padrão e esconderia os municípios. Sobe até o enquadramento dele (com folga), sem passar
 * de 90% do Brasil (`brasil`: menor dimensão da caixa do Brasil inteiro).
 */
export function limiarDoEstado(destino: Caixa, brasil: number): number {
  return Math.min(brasil * 0.9, Math.max(LIMIAR_ESTADO, Math.min(destino.w, destino.h) * 1.02));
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

export type Amostra = { x: number; y: number; t: number };
const JANELA = 80; // ms finais do gesto que dizem a velocidade
const FREIO = 260; // ms: constante de tempo do deslize

/** Velocidade do dedo ao soltar (px/ms); zero se ele parou antes de soltar. */
export function velocidadeFinal(amostras: Amostra[], agora: number): { x: number; y: number } {
  const ult = amostras.at(-1);
  const recentes = ult ? amostras.filter((a) => ult.t - a.t <= JANELA) : [];
  const pri = recentes[0];
  if (!ult || !pri || ult.t <= pri.t || agora - ult.t > 60) return { x: 0, y: 0 };
  return { x: (ult.x - pri.x) / (ult.t - pri.t), y: (ult.y - pri.y) / (ult.t - pri.t) };
}

/** Quanto o mapa já deslizou (px) `t` ms depois de o dedo soltar com velocidade `v`. */
export function deslize(v: { x: number; y: number }, t: number): { x: number; y: number } {
  const k = FREIO * (1 - Math.exp(-t / FREIO));
  return { x: v.x * k, y: v.y * k };
}

/** Retângulo em pixels do quadro. */
export type Retangulo = { x: number; y: number; w: number; h: number };

/**
 * Maiores retângulos do quadro que não tocam nenhum obstáculo (legenda, botões, trilha), em pixels.
 * Força bruta sobre as bordas dos obstáculos: são poucos.
 */
export function areasLivres(tela: { w: number; h: number }, obstaculos: Retangulo[]): Retangulo[] {
  const obs = obstaculos
    .map((o) => {
      const x0 = Math.max(0, o.x);
      const y0 = Math.max(0, o.y);
      const x1 = Math.min(tela.w, o.x + o.w);
      const y1 = Math.min(tela.h, o.y + o.h);
      return { x0, y0, x1, y1 };
    })
    .filter((o) => o.x1 > o.x0 && o.y1 > o.y0);
  const xs = [...new Set([0, tela.w, ...obs.flatMap((o) => [o.x0, o.x1])])].sort((a, b) => a - b);
  const ys = [...new Set([0, tela.h, ...obs.flatMap((o) => [o.y0, o.y1])])].sort((a, b) => a - b);
  const livres: Retangulo[] = [];
  for (let i = 0; i < xs.length; i++)
    for (let j = i + 1; j < xs.length; j++)
      for (let k = 0; k < ys.length; k++)
        for (let l = k + 1; l < ys.length; l++) {
          const [x0, x1, y0, y1] = [xs[i], xs[j], ys[k], ys[l]];
          if (obs.some((o) => o.x0 < x1 && o.x1 > x0 && o.y0 < y1 && o.y1 > y0)) continue;
          livres.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
        }
  const dentro = (a: Retangulo, b: Retangulo) =>
    a !== b && a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
  return livres.filter((a) => !livres.some((b) => dentro(a, b)));
}

/**
 * Caixa de viewBox (na proporção do quadro) que mostra o alvo o maior possível dentro de uma das
 * áreas livres, com `folga` (fração do alvo) de cada lado, e o centro do alvo no centro dessa área.
 */
export function encaixar(alvo: Caixa, tela: { w: number; h: number }, livres: Retangulo[], folga = 0.06): Caixa {
  const aw = alvo.w * (1 + 2 * folga);
  const ah = alvo.h * (1 + 2 * folga);
  const areas = livres.length ? livres : [{ x: 0, y: 0, w: tela.w, h: tela.h }];
  let melhor = areas[0];
  let escala = 0;
  for (const a of areas) {
    const s = Math.min(a.w / aw, a.h / ah); // pixels por unidade do mapa
    if (s > escala) {
      escala = s;
      melhor = a;
    }
  }
  const w = tela.w / escala;
  const h = tela.h / escala;
  const cx = alvo.x + alvo.w / 2;
  const cy = alvo.y + alvo.h / 2;
  return { x: cx - (melhor.x + melhor.w / 2) / escala, y: cy - (melhor.y + melhor.h / 2) / escala, w, h };
}

/** Quanto o alfinete e o nome do lugar ocupam em volta da ponta (px, já com respiro). */
export type Volta = { esquerda: number; direita: number; acima: number; abaixo: number };

/**
 * Onde fica a ponta do alfinete (px do quadro) para ele e o nome aparecerem inteiros: na maior área
 * livre em que os dois cabem, com a ponta no meio dela; um nome comprido a leva para a esquerda.
 */
export function lugarDoAlfinete(livres: Retangulo[], v: Volta): { x: number; y: number } {
  const w = v.esquerda + v.direita;
  const h = v.acima + v.abaixo;
  const cabem = livres.filter((a) => a.w >= w && a.h >= h);
  const a = (cabem.length ? cabem : livres).reduce((m, x) => (x.w * x.h > m.w * m.h ? x : m), { x: 0, y: 0, w: 0, h: 0 });
  return {
    x: Math.max(a.x + v.esquerda, Math.min(a.x + a.w / 2, a.x + a.w - v.direita)),
    y: a.y + v.acima + Math.max(0, (a.h - h) / 2),
  };
}

/**
 * O quadro do mapa mudou de lugar ou de tamanho na tela (`antes` → `depois`, em px): a caixa que deixa
 * o desenho nos mesmos pixels. A câmera parte do que a pessoa estava vendo, sem pulo.
 */
export function mesmoDesenho(c: Caixa, antes: Retangulo, depois: Retangulo): Caixa {
  const u = c.w / antes.w; // unidades do mapa por pixel
  return { x: c.x + (depois.x - antes.x) * u, y: c.y + (depois.y - antes.y) * u, w: depois.w * u, h: depois.h * u };
}

/** Textos do mapa que mudam com o aparelho: "toque" no celular, "clique" com mouse. */
export function textosMapa(toque: boolean): { dicaMunicipio: string; falhaMunicipios: string } {
  return {
    dicaMunicipio: toque ? 'Toque de novo para ver as plantas' : 'Clique para ver as plantas',
    falhaMunicipios: `Não deu para carregar os municípios. ${toque ? 'Toque' : 'Clique'} no estado para tentar de novo.`,
  };
}

/**
 * A trilha "Brasil › Estado" aparece com um estado em foco. No celular, menos no estado da cidade
 * escolhida: o cartão no pé do mapa já diz qual é. Escondida com `hidden` (não só por CSS), para não
 * empurrar o aviso do mapa para baixo.
 */
export function trilhaVisivel(s: { foco: string | null; cidade: string | null; celular: boolean }): boolean {
  return s.foco !== null && !(s.celular && s.foco === s.cidade);
}
