import { describe, expect, it } from 'vitest';
import { criarNotas, nomesDaFicha, outrosNomes } from '../src/lib/ficha';
import type { PlantaCompleta } from '../src/lib/tipos';

const p = {
  popular: 'pitangueira',
  nomes: ['Pitangueira', 'pitanga', 'ginja', 'árvore-da-pitanga'],
  nomes_citacoes: [{ nome: 'ginja', citacoes: [{ fonte: 8, local: 'p. 3' }] }],
} as unknown as PlantaCompleta;

describe('nomes da ficha', () => {
  it('não repete o nome principal', () => {
    expect(outrosNomes(p)).toEqual(['pitanga', 'ginja', 'árvore-da-pitanga']);
  });
  it('em ordem alfabética, cada um com a sua fonte; sem citação própria, a Flora', () => {
    const notas = criarNotas();
    expect(nomesDaFicha(p, notas, 2).map((n) => [n.nome, n.notas])).toEqual([
      ['árvore-da-pitanga', [1]],
      ['ginja', [2]],
      ['pitanga', [1]],
    ]);
    expect(notas.lista().map((n) => [n.fonte, n.locais])).toEqual([[2, ['nomes populares']], [8, ['p. 3']]]);
  });
});
