import { describe, expect, it } from 'vitest';
import { coordenadasValidas, municipioMaisProximo } from '../src/lib/gps';
import type { Municipio } from '../src/lib/tipos';
import municipios from '../dados/municipios.json';

const m = (g: number, lat: number, lon: number): Municipio => ({ g, n: String(g), uf: 'XX', b: ['Cerrado'], lat, lon });

describe('municipioMaisProximo', () => {
  it('ponto no centro de Curitiba devolve Curitiba (dados reais)', () => {
    const r = municipioMaisProximo(-25.4284, -49.2733, municipios as Municipio[]);
    expect(r.g).toBe(4106902);
    expect(r.n).toBe('Curitiba');
  });
  it('escolhe o menor, considerando cos(latitude) na longitude', () => {
    // a 60° de latitude 1° de longitude vale ~0,5° de latitude
    const perto = m(1, 60, 1.6);
    const longe = m(2, 61.0, 0);
    expect(municipioMaisProximo(60, 0, [longe, perto]).g).toBe(1);
  });
  it('empate desempata pelo menor geocódigo, em qualquer ordem', () => {
    const a = m(10, 1, 0), b = m(5, -1, 0);
    expect(municipioMaisProximo(0, 0, [a, b]).g).toBe(5);
    expect(municipioMaisProximo(0, 0, [b, a]).g).toBe(5);
  });
  it('lista vazia lança erro claro', () => {
    expect(() => municipioMaisProximo(0, 0, [])).toThrow();
  });
});

describe('coordenadasValidas', () => {
  it('aceita números finitos dentro da faixa', () => {
    expect(coordenadasValidas(-25.4, -49.2)).toBe(true);
    expect(coordenadasValidas(0, 0)).toBe(true);
  });
  it('recusa NaN, infinito, não-número e fora da faixa', () => {
    expect(coordenadasValidas(NaN, -49)).toBe(false);
    expect(coordenadasValidas(-25, Infinity)).toBe(false);
    expect(coordenadasValidas('-25' as unknown as number, -49)).toBe(false);
    expect(coordenadasValidas(91, 0)).toBe(false);
    expect(coordenadasValidas(0, -181)).toBe(false);
  });
});
