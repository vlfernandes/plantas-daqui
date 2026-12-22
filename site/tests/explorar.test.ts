import { describe, expect, it } from 'vitest';
import { novaSemente, ordemExplorar } from '../src/lib/explorar';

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
