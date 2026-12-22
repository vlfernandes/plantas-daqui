import { describe, expect, it } from 'vitest';
import { BIOMAS, slugBioma } from '../src/lib/biomas';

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
