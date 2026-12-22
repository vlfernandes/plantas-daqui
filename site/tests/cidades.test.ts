import { describe, expect, it } from 'vitest';
import { buscarCidades, indexarCidades, normalizar, rotuloCidade } from '../src/lib/cidades';
import type { Municipio } from '../src/lib/tipos';
import municipios from '../dados/municipios.json';

const m = (g: number, n: string, uf: string): Municipio => ({ g, n, uf, b: ['Cerrado'], lat: 0, lon: 0 });

describe('normalizar', () => {
  it('tira acentos, caixa, apóstrofos e pontuação', () => {
    expect(normalizar('  São  João d’Aliança ')).toBe('sao joao dalianca');
    expect(normalizar("Pau D'Arco")).toBe('pau darco');
    expect(normalizar('Curitiba – PR')).toBe('curitiba pr');
    expect(normalizar('MOGI-MIRIM')).toBe('mogi mirim');
  });
});

describe('buscarCidades', () => {
  const idx = indexarCidades([
    m(1, 'São Paulo', 'SP'),
    m(2, 'São Paulo de Olivença', 'AM'),
    m(3, 'Santo André', 'SP'),
    m(4, 'Paulo Afonso', 'BA'),
    m(5, 'Bom Jesus', 'PI'),
    m(6, 'Bom Jesus', 'RS'),
    m(7, 'Senador José Bento', 'MG'),
  ]);
  const g = (q: string, lim?: number) => buscarCidades(idx, q, lim).map((x) => x.g);

  it('prefixo sem acento acha com acento', () => {
    expect(g('sao p')).toEqual([1, 2]);
    expect(g('SÃO PAULO')).toEqual([1, 2]);
  });
  it('início do nome vem antes de início de palavra no meio', () => {
    expect(g('paulo')).toEqual([4, 1, 2]);
  });
  it('a UF no fim filtra homônimos', () => {
    expect(g('bom jesus')).toEqual([5, 6]);
    expect(g('bom jesus rs')).toEqual([6]);
    expect(g('Bom Jesus – PI')).toEqual([5]);
  });
  it('consulta vazia ou curta demais não lista nada', () => {
    expect(g('')).toEqual([]);
    expect(g('  ')).toEqual([]);
  });
  it('respeita o limite', () => {
    expect(g('s', 2)).toHaveLength(2);
  });
  it('dados reais: "curitiba" acha Curitiba-PR primeiro; "pau darco" acha os dois homônimos antes do "do Piauí"', () => {
    const real = indexarCidades(municipios as Municipio[]);
    expect(buscarCidades(real, 'curitiba')[0].g).toBe(4106902);
    const r = buscarCidades(real, "pau d'arco");
    expect(r.slice(0, 2).map((x) => x.uf).sort()).toEqual(['PA', 'TO']);
    expect(r[2].n).toBe("Pau D'Arco do Piauí");
  });
});

describe('rotuloCidade', () => {
  it('Município – UF', () => {
    expect(rotuloCidade(m(1, 'Curitiba', 'PR'))).toBe('Curitiba – PR');
  });
});
