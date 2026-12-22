import { describe, expect, it } from 'vitest';
import { arquivosDeBlocos, nomeCategoriaAmeaca, textoAmeaca } from '../src/lib/catalogo';

describe('catálogo', () => {
  it('categorias de ameaça por extenso', () => {
    expect(nomeCategoriaAmeaca('CR')).toBe('Criticamente em perigo');
    expect(nomeCategoriaAmeaca('EN')).toBe('Em perigo');
    expect(nomeCategoriaAmeaca('VU')).toBe('Vulnerável');
    expect(nomeCategoriaAmeaca('XX')).toBe('XX');
  });
  it('frase de ameaça', () => {
    expect(textoAmeaca('EN')).toBe('Ameaçada de extinção — categoria EN (Em perigo)');
    expect(textoAmeaca('XX')).toBe('Ameaçada de extinção — categoria XX');
  });
  it('blocos em ordem numérica, sem o índice', () => {
    expect(arquivosDeBlocos(['10.json', 'indice.json', '2.json', '0.json'])).toEqual(['0.json', '2.json', '10.json']);
  });
});
