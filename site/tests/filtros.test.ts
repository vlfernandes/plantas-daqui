import { describe, expect, it } from 'vitest';
import {
  camadasLigadas,
  contar,
  escreverFiltro,
  filtrar,
  lerFiltro,
  passaCalcada,
  type Camadas,
} from '../src/lib/filtros';
import type { PlantaResumo } from '../src/lib/tipos';
import curadas from '../dados/curadas.json';

const base: PlantaResumo = {
  id: 1,
  slug: 'base',
  popular: 'base',
  cientifico: 'Base base',
  tipo: 'arvore',
  foto: null,
  estados: ['PR'],
  biomas: ['Mata Atlântica'],
  luz: ['sol_pleno'],
  porte_m: 4,
  vaso_ou_chao: 'ambos',
  frutifera: true,
  abelhas: true,
  aves: true,
  beija_flor: true,
  outras_aves: true,
  cuidado: [],
  flor: [9, 10],
  borboletas: true,
  pets_sem_relatos: true,
  calcada_fio_ok: true,
  calcada_largura_min: 1.9,
  fauna: 5,
  ameacada: 'VU',
  endemica: true,
  espinhos: true,
  cresce_rapido: true,
};
const p = (slug: string, campos: Partial<PlantaResumo> = {}): PlantaResumo => ({ ...base, slug, ...campos });
const slugs = (l: PlantaResumo[]) => l.map((x) => x.slug);

// Uma camada de cada tipo; com todas ligadas, `base` passa.
const TODAS: Camadas[] = [
  { porte: 'pequeno' },
  { luz: 'sol_pleno' },
  { vaso: true },
  { vaso: false },
  { frutifera: true },
  { abelhas: true },
  { beija_flor: true },
  { outras_aves: true },
  { tipo: 'arvore' },
  { flor: 9 },
  { pets: true },
  { rapido: true },
  { endemica: true },
  { ameacada: true },
  { calcada: { temFio: true, largura: 3 } },
];

describe('filtrar', () => {
  it('sem camadas devolve tudo, na mesma ordem, sem alterar a entrada', () => {
    const l = [p('a'), p('b'), p('c')];
    const copia = structuredClone(l);
    expect(slugs(filtrar(l, {}))).toEqual(['a', 'b', 'c']);
    expect(l).toEqual(copia);
  });

  it('a planta completa passa em todas as camadas', () => {
    for (const c of TODAS) expect(filtrar([base], c)).toHaveLength(1);
  });

  it('campo sem dados (null) nunca passa em nenhuma camada', () => {
    const semPorte = p('sem-porte', { porte_m: null });
    const semLuz = p('sem-luz', { luz: null });
    const semVaso = p('sem-vaso', { vaso_ou_chao: null });
    const semFruta = p('sem-fruta', { frutifera: null });
    const semCalcada = p('sem-calcada', { calcada_fio_ok: false, calcada_largura_min: null });
    expect(filtrar([semPorte], { porte: 'pequeno' })).toEqual([]);
    expect(filtrar([semPorte], { porte: 'medio' })).toEqual([]);
    expect(filtrar([semPorte], { porte: 'grande' })).toEqual([]);
    expect(filtrar([semLuz], { luz: 'sol_pleno' })).toEqual([]);
    expect(filtrar([semVaso], { vaso: true })).toEqual([]);
    expect(filtrar([semVaso], { vaso: false })).toEqual([]);
    expect(filtrar([semFruta], { frutifera: true })).toEqual([]);
    expect(filtrar([semCalcada], { calcada: { temFio: false, largura: 5 } })).toEqual([]);
    expect(filtrar([semCalcada], { calcada: { temFio: true, largura: 5 } })).toEqual([]);
  });

  it('abelhas, aves e pets só passam com true', () => {
    expect(filtrar([p('x', { abelhas: false })], { abelhas: true })).toEqual([]);
    expect(filtrar([p('x', { outras_aves: false })], { outras_aves: true })).toEqual([]);
    expect(filtrar([p('x', { pets_sem_relatos: false })], { pets: true })).toEqual([]);
    expect(filtrar([p('x', { frutifera: false })], { frutifera: true })).toEqual([]);
  });

  it('cresce rápido, só no Brasil e ameaçada só passam com o dado', () => {
    expect(filtrar([p('x', { cresce_rapido: false })], { rapido: true })).toEqual([]);
    expect(filtrar([p('x', { endemica: false })], { endemica: true })).toEqual([]);
    expect(filtrar([p('x', { ameacada: null })], { ameacada: true })).toEqual([]);
    expect(camadasLigadas({ rapido: true, endemica: true, ameacada: true })).toBe(3);
    expect(lerFiltro(escreverFiltro({ camadas: { rapido: true, ameacada: true } })).camadas).toEqual({ rapido: true, ameacada: true });
  });

  it('porte: pequeno até 5 m, médio acima de 5 até 10 m, grande acima de 10 m', () => {
    const l = [p('p2', { porte_m: 2 }), p('p5', { porte_m: 5 }), p('p6', { porte_m: 6 }), p('p10', { porte_m: 10 }), p('p12', { porte_m: 12 })];
    expect(slugs(filtrar(l, { porte: 'pequeno' }))).toEqual(['p2', 'p5']);
    expect(slugs(filtrar(l, { porte: 'medio' }))).toEqual(['p6', 'p10']);
    expect(slugs(filtrar(l, { porte: 'grande' }))).toEqual(['p12']);
  });

  it('luz: passa se a planta aceita a luz pedida', () => {
    const l = [p('sol', { luz: ['sol_pleno'] }), p('ambas', { luz: ['sol_pleno', 'meia_sombra'] }), p('sombra', { luz: ['meia_sombra', 'sombra'] })];
    expect(slugs(filtrar(l, { luz: 'meia_sombra' }))).toEqual(['ambas', 'sombra']);
    expect(slugs(filtrar(l, { luz: 'sombra' }))).toEqual(['sombra']);
  });

  it('vaso: true aceita vaso e ambos; false aceita chão e ambos', () => {
    const l = [p('v', { vaso_ou_chao: 'vaso' }), p('c', { vaso_ou_chao: 'chao' }), p('a', { vaso_ou_chao: 'ambos' })];
    expect(slugs(filtrar(l, { vaso: true }))).toEqual(['v', 'a']);
    expect(slugs(filtrar(l, { vaso: false }))).toEqual(['c', 'a']);
  });

  it('camadas combinadas são E', () => {
    const l = [
      p('tudo'),
      p('sem-abelha', { abelhas: false }),
      p('grande', { porte_m: 12 }),
      p('sombra', { luz: ['sombra'] }),
    ];
    expect(slugs(filtrar(l, { abelhas: true, porte: 'pequeno', luz: 'sol_pleno' }))).toEqual(['tudo']);
    expect(slugs(filtrar(l, { abelhas: true, porte: 'grande' }))).toEqual(['grande']);
    expect(slugs(filtrar(l, { abelhas: true, porte: 'grande', luz: 'sombra' }))).toEqual([]);
  });

  it('camada booleana false é o mesmo que desligada (exceto vaso, que escolhe o chão)', () => {
    const l = [p('a', { abelhas: false, aves: false, pets_sem_relatos: false, frutifera: null })];
    expect(filtrar(l, { abelhas: false, outras_aves: false, pets: false, frutifera: false })).toHaveLength(1);
  });
});

describe('calçada (só calcada_fio_ok e calcada_largura_min, fórmula do Task 1)', () => {
  // (fio_ok, largura_min) que o exportador gera para porte 4, 8, 12 m e 4 m vetada sob fiação
  const pequena = p('pequena', { calcada_fio_ok: true, calcada_largura_min: 1.9 });
  const media = p('media', { calcada_fio_ok: false, calcada_largura_min: 3 });
  const grande = p('grande', { calcada_fio_ok: false, calcada_largura_min: 5 });
  const vetada = p('vetada', { calcada_fio_ok: false, calcada_largura_min: 1.9 });
  const nao = p('nao', { calcada_fio_ok: false, calcada_largura_min: null });
  const todas = [pequena, media, grande, vetada, nao];

  it('largura 1,5 m: nada passa, com ou sem fio', () => {
    expect(filtrar(todas, { calcada: { temFio: true, largura: 1.5 } })).toEqual([]);
    expect(filtrar(todas, { calcada: { temFio: false, largura: 1.5 } })).toEqual([]);
  });

  it('com fio: só quem tem calcada_fio_ok, em qualquer largura ≥ 1,90', () => {
    for (const w of [1.9, 3, 5]) {
      expect(slugs(filtrar(todas, { calcada: { temFio: true, largura: w } }))).toEqual(['pequena']);
    }
  });

  it('sem fio: largura ≥ calcada_largura_min', () => {
    expect(slugs(filtrar(todas, { calcada: { temFio: false, largura: 1.9 } }))).toEqual(['pequena', 'vetada']);
    expect(slugs(filtrar(todas, { calcada: { temFio: false, largura: 3 } }))).toEqual(['pequena', 'media', 'vetada']);
    expect(slugs(filtrar(todas, { calcada: { temFio: false, largura: 5 } }))).toEqual(['pequena', 'media', 'grande', 'vetada']);
  });

  it('não olha porte_m: a regra vem pronta do exportador', () => {
    const estranha = p('estranha', { porte_m: 30, calcada_fio_ok: true, calcada_largura_min: 1.9 });
    expect(passaCalcada(estranha, { temFio: true, largura: 1.9 })).toBe(true);
    const semPorte = p('sem-porte', { porte_m: null, calcada_fio_ok: true, calcada_largura_min: 1.9 });
    expect(passaCalcada(semPorte, { temFio: false, largura: 3 })).toBe(true);
  });

  it('com dados reais, bate com a fórmula largura≥1,90 e (fio_ok | largura≥largura_min)', () => {
    const reais = curadas as PlantaResumo[];
    for (const temFio of [true, false]) {
      for (const largura of [1.5, 1.9, 2.5, 3, 4, 5, 6]) {
        const esperado = reais.filter(
          (x) =>
            largura >= 1.9 &&
            (temFio ? x.calcada_fio_ok : x.calcada_largura_min !== null && largura >= x.calcada_largura_min),
        );
        expect(slugs(filtrar(reais, { calcada: { temFio, largura } }))).toEqual(slugs(esperado));
      }
    }
  });
});

describe('contar', () => {
  it('conta quantas passariam com uma camada a mais, mantendo as outras', () => {
    const l = [p('a'), p('b', { abelhas: false }), p('c', { outras_aves: false })];
    expect(contar(l, { abelhas: true }, { outras_aves: true })).toBe(1);
    expect(contar(l, {}, { abelhas: true })).toBe(2);
    expect(contar(l, { outras_aves: true }, { abelhas: false })).toBe(2);
  });
});

describe('filtro na URL (f=)', () => {
  it('ida e volta', () => {
    const estados = [
      { camadas: {} },
      { camadas: { porte: 'medio', luz: 'meia_sombra', vaso: false, frutifera: true, abelhas: true, outras_aves: true, pets: true } },
      { camadas: { vaso: true, calcada: { temFio: false, largura: 3 } } },
      { camadas: { calcada: { temFio: true, largura: 1.5 } } },
    ] as const;
    for (const e of estados) {
      const f = escreverFiltro({ camadas: e.camadas });
      expect(lerFiltro(f).camadas).toEqual(e.camadas);
    }
  });

  it('calçada pela metade fica guardada mas não filtra', () => {
    const f = escreverFiltro({ camadas: {}, fio: true });
    const r = lerFiltro(f);
    expect(r.camadas.calcada).toBeUndefined();
    expect(r.fio).toBe(true);
    expect(r.largura).toBeUndefined();
    const g = lerFiltro(escreverFiltro({ camadas: {}, largura: 5 }));
    expect(g.camadas.calcada).toBeUndefined();
    expect(g.largura).toBe(5);
  });

  it('escreve tokens legíveis e estáveis', () => {
    expect(escreverFiltro({ camadas: { abelhas: true, porte: 'pequeno', calcada: { temFio: false, largura: 1.9 } } })).toBe(
      'porte-pequeno,abelhas,fio-nao,largura-1.9',
    );
    expect(escreverFiltro({ camadas: {} })).toBe('');
  });

  it('ignora lixo, valores fora da lista e larguras desconhecidas', () => {
    expect(lerFiltro('porte-gigante,luz-lua,largura-2,xyz,,abelhas').camadas).toEqual({ abelhas: true });
    expect(lerFiltro(null).camadas).toEqual({});
    expect(lerFiltro('').camadas).toEqual({});
  });

  it('camadasLigadas conta as camadas que filtram de fato', () => {
    expect(camadasLigadas({})).toBe(0);
    expect(camadasLigadas({ abelhas: true, outras_aves: false, vaso: false, calcada: { temFio: true, largura: 3 } })).toBe(3);
  });
});

describe('tipo, mês de flor e aves', () => {
  it('beija-flor não responde por quem come a fruta', () => {
    const so = p('so-beija-flor', { outras_aves: false });
    expect(filtrar([so], { frutifera: true, outras_aves: true })).toEqual([]);
    expect(filtrar([so], { beija_flor: true })).toHaveLength(1);
  });
  it('mês sem flor e planta sem dado de flor não passam', () => {
    expect(filtrar([base], { flor: 1 })).toEqual([]);
    expect(filtrar([p('x', { flor: null })], { flor: 9 })).toEqual([]);
  });
  it('vão e voltam pelo endereço; valor inválido é ignorado', () => {
    expect(lerFiltro(escreverFiltro({ camadas: { tipo: 'trepadeira', flor: 12 } })).camadas).toEqual({ tipo: 'trepadeira', flor: 12 });
    expect(lerFiltro('tipo-dragao,flor-13,flor-0,aves').camadas).toEqual({});
  });
});
