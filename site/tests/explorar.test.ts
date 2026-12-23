import { describe, expect, it } from 'vitest';
import { cartaoExplorar, LOTE_EXPLORAR, novaSemente, ordemExplorar, quantosMontar, selosExplorar, sessaoExplorar } from '../src/lib/explorar';
import type { PlantaResumo } from '../src/lib/tipos';

const planta = (slug: string) => ({ slug });
const lista = Array.from({ length: 20 }, (_, i) => planta(`p${i}`));
const slugs = (l: { slug: string }[]) => l.map((p) => p.slug);

describe('ordemExplorar', () => {
  it('as vistas vão para o fim', () => {
    const vistos = ['p0', 'p3', 'p7'];
    const r = ordemExplorar(lista, vistos, 42);
    expect(slugs(r.slice(-3)).sort()).toEqual([...vistos].sort());
    expect(slugs(r.slice(0, -3)).some((s) => vistos.includes(s))).toBe(false);
  });

  it('não perde nem repete plantas', () => {
    const r = ordemExplorar(lista, ['p1', 'nao-existe'], 7);
    expect(slugs(r).sort()).toEqual(slugs(lista).sort());
  });

  it('mesma semente, mesma ordem (estável); outra semente, outra ordem', () => {
    expect(slugs(ordemExplorar(lista, [], 123))).toEqual(slugs(ordemExplorar(lista, [], 123)));
    expect(slugs(ordemExplorar(lista, [], 123))).not.toEqual(slugs(ordemExplorar(lista, [], 124)));
  });

  it('embaralha (não devolve a ordem de entrada)', () => {
    expect(slugs(ordemExplorar(lista, [], 99))).not.toEqual(slugs(lista));
  });

  it('marcar mais uma como vista só move essa para o fim', () => {
    const antes = slugs(ordemExplorar(lista, ['p2'], 5));
    const depois = slugs(ordemExplorar(lista, ['p2', antes[0]], 5));
    expect(depois.slice(0, -2)).toEqual(antes.slice(1, -1));
  });

  it('não mexe na lista recebida', () => {
    const copia = slugs(lista);
    ordemExplorar(lista, ['p0'], 1);
    expect(slugs(lista)).toEqual(copia);
  });
});

describe('novaSemente', () => {
  it('inteiro positivo de 32 bits', () => {
    const s = novaSemente(() => 0.5);
    expect(Number.isInteger(s)).toBe(true);
    expect(s).toBeGreaterThan(0);
    expect(s).toBeLessThan(2 ** 32);
  });
});

describe('sessaoExplorar', () => {
  it('sem sessão guardada: nova, com os vistos de agora e semente positiva', () => {
    const s = sessaoExplorar(undefined, ['a'], () => 0.5);
    expect(s.nova).toBe(true);
    expect(s.vistos).toEqual(['a']);
    expect(s.semente).toBeGreaterThan(0);
  });

  it('sessão guardada válida: devolve a mesma (voltar não embaralha)', () => {
    expect(sessaoExplorar({ semente: 7, vistos: ['b'] }, ['a', 'b'])).toEqual({ semente: 7, vistos: ['b'], nova: false });
  });

  it('lixo guardado: sessão nova', () => {
    for (const lixo of [{ semente: 'x' }, null, [], { semente: 7, vistos: [1] }, { semente: 0, vistos: [] }, 'texto']) {
      expect(sessaoExplorar(lixo, ['a']).nova).toBe(true);
    }
  });

  it('cada abertura nova muda a primeira planta, e as vistas ficam sempre no fim', () => {
    const vistos = ['p0', 'p3', 'p7'];
    const rands = Array.from({ length: 10 }, (_, i) => () => (i + 0.5) / 10);
    const primeiras = rands.map((rand) => {
      const s = sessaoExplorar(undefined, vistos, rand);
      const ordem = slugs(ordemExplorar(lista, s.vistos, s.semente));
      expect(ordem.slice(-3).sort()).toEqual([...vistos].sort());
      return ordem[0];
    });
    expect(new Set(primeiras).size).toBeGreaterThan(1);
  });
});

const resumo = (extra: Partial<PlantaResumo> = {}): PlantaResumo => ({
  id: 1,
  slug: 'x',
  popular: 'x',
  cientifico: 'X x',
  tipo: 'arvore',
  foto: null,
  estados: [],
  biomas: [],
  luz: null,
  porte_m: null,
  vaso_ou_chao: null,
  frutifera: null,
  abelhas: false,
  aves: false,
  borboletas: false,
  pets_sem_relatos: false,
  calcada_fio_ok: false,
  calcada_largura_min: null,
  fauna: 0,
  ...extra,
});

describe('selosExplorar', () => {
  it('flags falsas ou nulas não geram selo', () => {
    expect(selosExplorar(resumo())).toEqual([]);
    expect(selosExplorar(resumo({ frutifera: false, luz: [], vaso_ou_chao: 'chao' }))).toEqual([]);
  });

  it('tudo verdadeiro: na ordem, com os ícones da ficha e os rótulos do site', () => {
    const s = selosExplorar(
      resumo({
        frutifera: true,
        abelhas: true,
        aves: true,
        borboletas: true,
        porte_m: 0.5,
        luz: ['sol_pleno', 'meia_sombra'],
        vaso_ou_chao: 'ambos',
      }),
    );
    expect(s.map((x) => x.simbolo)).toEqual([
      'selo-fruta',
      'selo-abelhas',
      'selo-aves',
      'ficha-borboletas',
      'ficha-porte',
      'ficha-luz',
      'ficha-vaso',
    ]);
    expect(s.find((x) => x.simbolo === 'ficha-porte')!.curto).toBe('até 0,5 m');
    expect(s.find((x) => x.simbolo === 'ficha-luz')!.curto).toBe('sol pleno ou meia-sombra');
    for (const x of s) expect(x.completo.length).toBeGreaterThan(0);
  });

  it('vaso só com vaso ou ambos', () => {
    expect(selosExplorar(resumo({ vaso_ou_chao: 'vaso' })).map((x) => x.simbolo)).toEqual(['ficha-vaso']);
    expect(selosExplorar(resumo({ vaso_ou_chao: 'ambos' })).map((x) => x.simbolo)).toEqual(['ficha-vaso']);
  });
});

describe('cartaoExplorar', () => {
  it('biomas na ordem do site e poucos estados por extenso', () => {
    const c = cartaoExplorar(resumo({ biomas: ['Pampa', 'Amazônia'], estados: ['SP', 'AM'] }));
    expect(c.biomas).toEqual(['amazonia', 'pampa']);
    expect(c.estados).toBe('AM · SP');
    expect(c.fotos).toEqual([]);
  });

  it('muitos estados viram contagem, e a foto leva crédito e origem', () => {
    const foto = { url: 'https://x/medium.jpg', autor: '(c) Ana, some rights reserved (CC BY)', licenca: 'cc-by', origem: 'https://o' } as const;
    const c = cartaoExplorar(resumo({ estados: ['AC', 'AM', 'BA', 'CE', 'ES', 'GO', 'MA'], foto }));
    expect(c.estados).toBe('em 7 estados');
    expect(c.fotos).toEqual([{ url: 'https://x/medium.jpg', credito: 'Foto: Ana · CC BY', origem: 'https://o' }]);
  });

  it('com as fotos da ficha, leva todas, a principal primeiro', () => {
    const foto = (n: number) =>
      ({
        url: `https://inaturalist-open-data.s3.amazonaws.com/photos/${n}/medium.jpg`,
        autor: '(c) Ana, some rights reserved (CC BY)',
        licenca: 'cc-by',
        origem: `https://www.inaturalist.org/photos/${n}`,
      }) as const;
    expect(cartaoExplorar(resumo({ foto: foto(1) }), [foto(1), foto(2)]).fotos).toEqual(['1.jpg Ana · CC BY', '2.jpg Ana · CC BY']);
  });
});

describe('quantosMontar', () => {
  it('abrindo: um lote; voltando: os que já estavam montados, sem passar do total', () => {
    expect(quantosMontar(undefined, 348)).toBe(LOTE_EXPLORAR);
    expect(quantosMontar('30', 348)).toBe(LOTE_EXPLORAR);
    expect(quantosMontar(30, 348)).toBe(30);
    expect(quantosMontar(999, 348)).toBe(348);
    expect(quantosMontar(undefined, 3)).toBe(3);
  });
});
