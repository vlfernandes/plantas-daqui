import { describe, expect, it } from 'vitest';
import { abaAtual, direcaoCabecalho } from '../src/lib/navegacao';

describe('abaAtual', () => {
  for (const base of ['/', '/plantas/']) {
    const p = (c: string) => `${base.replace(/\/$/, '')}${c}`;
    describe(`com base ${base}`, () => {
      it('início, onde e planta → inicio', () => {
        expect(abaAtual(p('/'), base)).toBe('inicio');
        expect(abaAtual(p('/onde/'), base)).toBe('inicio');
        expect(abaAtual(p('/planta/pitangueira/'), base)).toBe('inicio');
      });
      it('explorar, favoritos e busca', () => {
        expect(abaAtual(p('/explorar/'), base)).toBe('explorar');
        expect(abaAtual(p('/favoritos/'), base)).toBe('favoritos');
        expect(abaAtual(p('/busca/'), base)).toBe('buscar');
      });
      it('espécie do catálogo → buscar', () => {
        expect(abaAtual(p('/especie/eugenia-uniflora/'), base)).toBe('buscar');
      });
      it('aceita caminho sem barra final', () => {
        expect(abaAtual(p('/explorar'), base)).toBe('explorar');
        expect(abaAtual(p('/busca'), base)).toBe('buscar');
      });
      it('rotas desconhecidas → null', () => {
        expect(abaAtual(p('/sobre/'), base)).toBeNull();
        expect(abaAtual(p('/404/'), base)).toBeNull();
        expect(abaAtual(p('/exploradores/'), base)).toBeNull();
      });
    });
  }
  it('base sem barra final e raiz da base sem barra', () => {
    expect(abaAtual('/plantas', '/plantas/')).toBe('inicio');
    expect(abaAtual('/plantas/favoritos/', '/plantas')).toBe('favoritos');
  });
  it('caminho fora da base → null', () => {
    expect(abaAtual('/outro/explorar/', '/plantas/')).toBeNull();
  });
});

describe('direcaoCabecalho', () => {
  it('descer além do limiar → esconder', () => {
    expect(direcaoCabecalho(300, 320, 10, 70)).toBe('esconder');
  });
  it('subir além do limiar → mostrar', () => {
    expect(direcaoCabecalho(320, 300, 10, 70)).toBe('mostrar');
  });
  it('perto do topo (y menor que a altura do cabeçalho) → mostrar, mesmo descendo', () => {
    expect(direcaoCabecalho(10, 60, 10, 70)).toBe('mostrar');
    expect(direcaoCabecalho(0, 0, 10, 70)).toBe('mostrar');
  });
  it('rebote do topo (y negativo) → mostrar', () => {
    expect(direcaoCabecalho(5, -20, 10, 70)).toBe('mostrar');
  });
  it('movimento menor que o limiar → manter', () => {
    expect(direcaoCabecalho(300, 305, 10, 70)).toBe('manter');
    expect(direcaoCabecalho(300, 296, 10, 70)).toBe('manter');
    expect(direcaoCabecalho(300, 300, 10, 70)).toBe('manter');
  });
  it('sem altura, o limiar vale como topo', () => {
    expect(direcaoCabecalho(0, 8, 10)).toBe('mostrar');
    expect(direcaoCabecalho(100, 130, 10)).toBe('esconder');
  });
});
