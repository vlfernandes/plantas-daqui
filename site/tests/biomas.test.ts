import { describe, expect, it } from 'vitest';
import { BIOMAS, biomaPorSlug, doBioma, noBioma, slugBioma } from '../src/lib/biomas';

describe('slugBioma', () => {
  it('converte o nome do IBGE no slug usado em data-bioma', () => {
    expect(slugBioma('Amazônia')).toBe('amazonia');
    expect(slugBioma('Mata Atlântica')).toBe('mata-atlantica');
    expect(slugBioma('Pantanal')).toBe('pantanal');
  });
  it('cobre os seis biomas, na ordem da legenda', () => {
    expect(BIOMAS.map((b) => b.slug)).toEqual([
      'amazonia', 'caatinga', 'cerrado', 'mata-atlantica', 'pampa', 'pantanal',
    ]);
  });
});

describe('doBioma e biomaPorSlug', () => {
  it('preposição de cada bioma', () => {
    expect(doBioma('Amazônia')).toBe('da Amazônia');
    expect(doBioma('Caatinga')).toBe('da Caatinga');
    expect(doBioma('Mata Atlântica')).toBe('da Mata Atlântica');
    expect(doBioma('Cerrado')).toBe('do Cerrado');
    expect(doBioma('Pampa')).toBe('do Pampa');
    expect(doBioma('Pantanal')).toBe('do Pantanal');
    expect(noBioma('Mata Atlântica')).toBe('na Mata Atlântica');
    expect(noBioma('Pampa')).toBe('no Pampa');
  });
  it('slug válido ou null', () => {
    expect(biomaPorSlug('pampa')?.nome).toBe('Pampa');
    expect(biomaPorSlug('marte')).toBeNull();
    expect(biomaPorSlug(null)).toBeNull();
  });
});
