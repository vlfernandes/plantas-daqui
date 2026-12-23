import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { abrirFoto, compactarFoto, indiceVisivel, linkGoogleImagens, passar, textoContador, vizinhas } from '../src/lib/galeria';
import { creditoFoto } from '../src/lib/rotulos';
import type { Foto, PlantaCompleta } from '../src/lib/tipos';

describe('deslizar', () => {
  it('a foto visível é a que ocupa a maior parte, dentro dos limites', () => {
    expect(indiceVisivel(0, 390, 10)).toBe(0);
    expect(indiceVisivel(194, 390, 10)).toBe(0);
    expect(indiceVisivel(196, 390, 10)).toBe(1);
    expect(indiceVisivel(-30, 390, 10)).toBe(0); // elástico do iOS
    expect(indiceVisivel(9999, 390, 10)).toBe(9);
    expect(indiceVisivel(100, 0, 10)).toBe(0); // trilho ainda escondido
  });
  it('passar não dá a volta', () => {
    expect([passar(0, -1, 3), passar(0, 1, 3), passar(2, 1, 3)]).toEqual([0, 1, 2]);
  });
  it('só as vizinhas', () => {
    expect(vizinhas(0, 10)).toEqual([0, 1]);
    expect(vizinhas(4, 10)).toEqual([4, 5, 3]);
    expect(vizinhas(9, 10)).toEqual([9, 8]);
    expect(vizinhas(0, 1)).toEqual([0]);
  });
  it('contador', () => expect(textoContador(2, 10)).toBe('3 de 10'));
});

it('Google Imagens pelo nome científico', () => {
  const u = new URL(linkGoogleImagens('Ilex paraguariensis var. vestita'));
  expect(u.origin + u.pathname).toBe('https://www.google.com/search');
  expect(u.searchParams.get('q')).toBe('Ilex paraguariensis var. vestita');
});

describe('foto em uma linha', () => {
  const pasta = join(__dirname, '../dados/plantas');
  const fotos = readdirSync(pasta).flatMap((f) => (JSON.parse(readFileSync(join(pasta, f), 'utf-8')) as PlantaCompleta).fotos);

  it('ida e volta sem perda em todas as fotos das fichas', () => {
    expect(fotos.length).toBeGreaterThan(0);
    for (const f of fotos) {
      const linha = compactarFoto(f);
      expect(typeof linha, f.url).toBe('string');
      expect(abrirFoto(linha)).toEqual({ url: f.url, credito: creditoFoto(f), origem: f.origem });
    }
  });
  it('fora do padrão do iNaturalist: vai por extenso', () => {
    const f: Foto = { url: 'https://x/medium.jpg', autor: '(c) Ana, some rights reserved (CC BY)', licenca: 'cc-by', origem: 'https://o' };
    expect(abrirFoto(compactarFoto(f))).toEqual({ url: f.url, credito: 'Foto: Ana · CC BY', origem: 'https://o' });
  });
});
