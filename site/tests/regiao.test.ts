import { describe, expect, it } from 'vitest';
import { biomaEscolhido, plantasDaRegiao } from '../src/lib/regiao';
import type { PlantaResumo } from '../src/lib/tipos';
import curadas from '../dados/curadas.json';

const p = (slug: string, estados: string[], biomas: PlantaResumo['biomas']) =>
  ({ slug, estados, biomas }) as PlantaResumo;

describe('plantasDaRegiao', () => {
  const lista = [
    p('a', ['PR', 'SP'], ['Mata Atlântica']),
    p('b', ['PR'], ['Cerrado']),
    p('c', ['SC'], ['Mata Atlântica']),
    p('d', ['SP', 'PR'], ['Cerrado', 'Mata Atlântica']),
  ];
  it('exige UF e bioma ao mesmo tempo, mantendo a ordem', () => {
    expect(plantasDaRegiao(lista, 'PR', 'Mata Atlântica').map((x) => x.slug)).toEqual(['a', 'd']);
  });
  it('devolve [] quando nada casa ou a lista é vazia', () => {
    expect(plantasDaRegiao(lista, 'AC', 'Amazônia')).toEqual([]);
    expect(plantasDaRegiao([], 'PR', 'Cerrado')).toEqual([]);
  });
  it('não altera a entrada', () => {
    const copia = [...lista];
    plantasDaRegiao(lista, 'PR', 'Cerrado');
    expect(lista).toEqual(copia);
  });
  it('com dados reais, todo resultado lista UF e bioma', () => {
    const r = plantasDaRegiao(curadas as PlantaResumo[], 'PR', 'Mata Atlântica');
    expect(r.length).toBeGreaterThan(0);
    for (const x of r) {
      expect(x.estados).toContain('PR');
      expect(x.biomas).toContain('Mata Atlântica');
    }
  });
});

describe('biomaEscolhido', () => {
  it('usa o bioma do parâmetro se for do município', () => {
    expect(biomaEscolhido(['Pantanal', 'Cerrado'], 'cerrado')).toBe('Cerrado');
  });
  it('senão, o predominante (primeiro)', () => {
    expect(biomaEscolhido(['Pantanal', 'Cerrado'], 'pampa')).toBe('Pantanal');
    expect(biomaEscolhido(['Pantanal', 'Cerrado'], null)).toBe('Pantanal');
    expect(biomaEscolhido(['Pantanal'], 'nada')).toBe('Pantanal');
  });
  it('município sem bioma: null', () => {
    expect(biomaEscolhido([], 'cerrado')).toBeNull();
  });
});
