import { describe, expect, it } from 'vitest';
import {
  areasLivres,
  textosMapa,
  trilhaVisivel,
  arrastar,
  encaixar,
  LIMIAR_ESTADO,
  limiarDoEstado,
  lugarDoAlfinete,
  mesmoDesenho,
  deslize,
  velocidadeFinal,
  limitar,
  nivelDaCaixa,
  zoomNoPonto,
  type Limites,
} from '../src/lib/mapaGestos';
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
  it('estado grande (Amazonas): o limiar sobe até o enquadramento do estado', () => {
    const am = { x: 60, y: 120, w: 470, h: 470 };
    expect(nivelDaCaixa(am)).toBe('brasil');
    expect(nivelDaCaixa(am, limiarDoEstado(am, 800))).toBe('estado');
  });
  it('o limiar do estado nunca passa de 90% do Brasil e nunca desce do padrão', () => {
    expect(limiarDoEstado({ x: 0, y: 0, w: 900, h: 900 }, 800)).toBe(720);
    expect(limiarDoEstado({ x: 0, y: 0, w: 100, h: 100 }, 800)).toBe(LIMIAR_ESTADO);
  });
});

describe('areasLivres', () => {
  it('sem obstáculos, o quadro inteiro', () => {
    expect(areasLivres({ w: 400, h: 300 }, [])).toEqual([{ x: 0, y: 0, w: 400, h: 300 }]);
  });
  it('legenda no canto de baixo à direita: sobram a faixa de cima e a da esquerda', () => {
    const a = areasLivres({ w: 600, h: 800 }, [{ x: 250, y: 500, w: 350, h: 300 }]);
    expect(a).toContainEqual({ x: 0, y: 0, w: 600, h: 500 });
    expect(a).toContainEqual({ x: 0, y: 0, w: 250, h: 800 });
    expect(a).toHaveLength(2);
  });
  it('ignora a parte do obstáculo fora do quadro', () => {
    const a = areasLivres({ w: 100, h: 100 }, [{ x: 80, y: -20, w: 50, h: 40 }]);
    expect(a).toContainEqual({ x: 0, y: 0, w: 80, h: 100 });
    expect(a).toContainEqual({ x: 0, y: 20, w: 100, h: 80 });
  });
});

describe('encaixar', () => {
  const tela = { w: 600, h: 800 };
  it('sem obstáculos, centraliza o alvo no quadro com folga', () => {
    const c = encaixar({ x: 100, y: 100, w: 100, h: 100 }, tela, [{ x: 0, y: 0, w: 600, h: 800 }], 0);
    expect(c.w).toBeCloseTo(100);
    expect(c.h).toBeCloseTo((100 * 800) / 600);
    expect(c.x + c.w / 2).toBeCloseTo(150);
    expect(c.y + c.h / 2).toBeCloseTo(150);
  });
  it('cabe na área livre escolhida: o centro do alvo cai no centro dela', () => {
    const livres = [
      { x: 0, y: 0, w: 600, h: 500 },
      { x: 0, y: 0, w: 250, h: 800 },
    ];
    const alvo = { x: 0, y: 0, w: 200, h: 100 }; // largo: vai para a faixa de cima
    const c = encaixar(alvo, tela, livres, 0);
    const escala = tela.w / c.w; // px por unidade
    expect(escala).toBeCloseTo(3); // 600 / 200
    // centro do alvo (100, 50) em pixels = centro da área (300, 250)
    expect((100 - c.x) * escala).toBeCloseTo(300);
    expect((50 - c.y) * escala).toBeCloseTo(250);
    expect(c.h).toBeCloseTo(c.w * (800 / 600));
  });
  it('alvo alto vai para a faixa da esquerda', () => {
    const livres = [
      { x: 0, y: 0, w: 600, h: 500 },
      { x: 0, y: 0, w: 250, h: 800 },
    ];
    const c = encaixar({ x: 0, y: 0, w: 50, h: 300 }, tela, livres, 0);
    const escala = tela.w / c.w;
    expect(escala).toBeCloseTo(800 / 300);
    expect((25 - c.x) * escala).toBeCloseTo(125);
  });
});

describe('textosMapa (toque ou mouse)', () => {
  it('erro dos municípios fala em tocar ou clicar, conforme o aparelho', () => {
    expect(textosMapa(true).falhaMunicipios).toBe('Não deu para carregar os municípios. Toque no estado para tentar de novo.');
    expect(textosMapa(false).falhaMunicipios).toBe('Não deu para carregar os municípios. Clique no estado para tentar de novo.');
  });

  it('dica do município não muda', () => {
    expect(textosMapa(true).dicaMunicipio).toBe('Toque de novo para ver as plantas');
    expect(textosMapa(false).dicaMunicipio).toBe('Clique para ver as plantas');
  });
});

describe('trilhaVisivel (a trilha "Brasil › Estado")', () => {
  it('aparece com um estado em foco', () => {
    expect(trilhaVisivel({ foco: 'BA', cidade: null, celular: true })).toBe(true);
    expect(trilhaVisivel({ foco: null, cidade: null, celular: true })).toBe(false);
  });
  it('no celular some no estado da cidade escolhida (o cartão no pé do mapa já diz) e volta em outro estado', () => {
    expect(trilhaVisivel({ foco: 'SP', cidade: 'SP', celular: true })).toBe(false);
    expect(trilhaVisivel({ foco: 'MG', cidade: 'SP', celular: true })).toBe(true);
  });
  it('no computador aparece sempre que há estado em foco', () => {
    expect(trilhaVisivel({ foco: 'SP', cidade: 'SP', celular: false })).toBe(true);
  });
});

describe('lugarDoAlfinete', () => {
  // em volta da ponta: 20 px à esquerda, 130 à direita (o nome), 50 acima, 10 abaixo
  const volta = { esquerda: 20, direita: 130, acima: 50, abaixo: 10 };
  const inteiro = (p: { x: number; y: number }, a: { x: number; y: number; w: number; h: number }, v = volta) =>
    p.x - v.esquerda >= a.x && p.x + v.direita <= a.x + a.w && p.y - v.acima >= a.y && p.y + v.abaixo <= a.y + a.h;

  it('quadro livre: a ponta no meio da largura, e o conjunto no meio da altura', () => {
    expect(lugarDoAlfinete([{ x: 0, y: 0, w: 400, h: 300 }], volta)).toEqual({ x: 200, y: 170 });
  });
  it('nome comprido: anda para a esquerda só o bastante para o nome caber inteiro', () => {
    const p = lugarDoAlfinete([{ x: 0, y: 0, w: 400, h: 300 }], { ...volta, direita: 260 });
    expect(p.x).toBe(140);
  });
  it('fica na maior área onde o conjunto cabe, longe do cartão e dos botões', () => {
    const tela = { w: 640, h: 580 };
    const cartao = { x: 304, y: 430, w: 336, h: 150 };
    const botoes = { x: 574, y: 0, w: 66, h: 156 };
    const trilha = { x: 0, y: 0, w: 270, h: 64 };
    const p = lugarDoAlfinete(areasLivres(tela, [cartao, botoes, trilha]), volta);
    for (const o of [cartao, botoes, trilha]) {
      const cruza =
        p.x - volta.esquerda < o.x + o.w && p.x + volta.direita > o.x && p.y - volta.acima < o.y + o.h && p.y + volta.abaixo > o.y;
      expect(cruza).toBe(false);
    }
    expect(inteiro(p, { x: 0, y: 0, ...tela })).toBe(true);
  });
  it('prefere uma área menor onde cabe a uma maior onde o nome sairia', () => {
    const fina = { x: 0, y: 0, w: 100, h: 900 }; // maior, mas estreita demais
    const larga = { x: 0, y: 0, w: 300, h: 100 };
    expect(inteiro(lugarDoAlfinete([fina, larga], volta), larga)).toBe(true);
  });
  it('não cabe em lugar nenhum: o alfinete fica dentro, o nome é que passa', () => {
    const p = lugarDoAlfinete([{ x: 10, y: 10, w: 90, h: 40 }], volta);
    expect(p.x).toBe(30);
    expect(p.y).toBe(60);
  });
  it('sem área livre nenhuma, não quebra', () => {
    const p = lugarDoAlfinete([], volta);
    expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
  });
});

describe('mesmoDesenho (o quadro muda de lugar ou de tamanho, o desenho não)', () => {
  const naTela = (c: Caixa, q: Caixa, x: number, y: number) => [
    q.x + ((x - c.x) / c.w) * q.w,
    q.y + ((y - c.y) / c.h) * q.h,
  ];
  it('cada ponto do mapa continua no mesmo pixel', () => {
    const c = { x: -200, y: 0, w: 1200, h: 800 };
    const antes = { x: 18, y: 461, w: 390, h: 260 };
    const depois = { x: 18, y: 75, w: 390, h: 498 };
    const d = mesmoDesenho(c, antes, depois);
    for (const [x, y] of [
      [0, 0],
      [413, 505],
      [800, 800],
    ]) {
      const a = naTela(c, antes, x, y);
      const b = naTela(d, depois, x, y);
      expect(b[0]).toBeCloseTo(a[0], 6);
      expect(b[1]).toBeCloseTo(a[1], 6);
    }
    expect(d.w / d.h).toBeCloseTo(depois.w / depois.h, 6); // já na proporção do quadro novo
  });
  it('quadro igual: a mesma caixa', () => {
    const c = { x: 10, y: 20, w: 300, h: 200 };
    const q = { x: 5, y: 7, w: 600, h: 400 };
    perto(mesmoDesenho(c, q, q), c);
  });
});

describe('inércia do arrasto com um dedo', () => {
  it('velocidade pelas amostras dos últimos 80 ms, em px/ms', () => {
    const v = velocidadeFinal(
      [
        { x: 0, y: 0, t: 0 },
        { x: 500, y: 0, t: 100 }, // antiga: não conta
        { x: 520, y: 10, t: 140 },
        { x: 540, y: 20, t: 180 },
      ],
      185,
    );
    expect(v.x).toBeCloseTo(0.5);
    expect(v.y).toBeCloseTo(0.25);
  });
  it('dedo parado antes de soltar, ou só uma amostra: sem deslize', () => {
    expect(velocidadeFinal([{ x: 0, y: 0, t: 0 }, { x: 50, y: 0, t: 40 }], 200)).toEqual({ x: 0, y: 0 });
    expect(velocidadeFinal([{ x: 0, y: 0, t: 0 }], 5)).toEqual({ x: 0, y: 0 });
  });
  it('desliza cada vez mais devagar e para', () => {
    const v = { x: 1, y: 0 };
    const [a, b, c] = [100, 200, 300].map((t) => deslize(v, t).x);
    expect(a).toBeGreaterThan(0);
    expect(b - a).toBeLessThan(a);
    expect(c - b).toBeLessThan(b - a);
    expect(deslize(v, 5000).x).toBeCloseTo(deslize(v, 9000).x, 3);
  });
});
