import { describe, expect, it } from 'vitest';
import { cidadeLembrada, esquecerCidade, lembrarCidade } from '../src/lib/lugarLembrado';
import type { Municipio } from '../src/lib/tipos';

const BH: Municipio = { g: 3106200, n: 'Belo Horizonte', uf: 'MG', b: ['Cerrado', 'Mata Atlântica'], lat: -19.9, lon: -43.9 };

function guarda(inicial: Record<string, string> = {}) {
  const m = new Map(Object.entries(inicial));
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

describe('cidade lembrada na visita', () => {
  it('devolve a última cidade mostrada', () => {
    const g = guarda();
    expect(cidadeLembrada(g)).toBeNull();
    lembrarCidade({ ...BH, n: 'Betim' }, g);
    lembrarCidade(BH, g);
    expect(cidadeLembrada(g)).toEqual(BH);
  });

  it('esquece quando a pessoa fecha o cartão', () => {
    const g = guarda();
    lembrarCidade(BH, g);
    esquecerCidade(g);
    expect(cidadeLembrada(g)).toBeNull();
  });

  it('ignora o que não é uma cidade inteira', () => {
    for (const v of ['{', '3', '{"g":1}', JSON.stringify({ ...BH, b: [] }), JSON.stringify({ ...BH, lat: null })])
      expect(cidadeLembrada(guarda({ 'plantasdaqui:cidade': v }))).toBeNull();
  });

  it('sem armazenamento, não quebra', () => {
    const quebrada = {
      getItem: () => { throw new Error('bloqueado'); },
      setItem: () => { throw new Error('cheio'); },
      removeItem: () => { throw new Error('bloqueado'); },
    };
    expect(() => lembrarCidade(BH, quebrada)).not.toThrow();
    expect(cidadeLembrada(quebrada)).toBeNull();
    expect(() => esquecerCidade(quebrada)).not.toThrow();
  });
});
