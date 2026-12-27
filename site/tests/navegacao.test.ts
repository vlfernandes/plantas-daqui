import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ABAS, abaAtual, direcaoCabecalho, linksCabecalho, MEDIA_CABECALHO_GRUDADO } from '../src/lib/navegacao';

describe('abaAtual', () => {
  for (const base of ['/', '/plantas/']) {
    const p = (c: string) => `${base.replace(/\/$/, '')}${c}`;
    describe(`com base ${base}`, () => {
      it('início, onde e planta → inicio', () => {
        expect(abaAtual(p('/'), base)).toBe('inicio');
        expect(abaAtual(p('/onde/'), base)).toBe('inicio');
        expect(abaAtual(p('/arvore-na-calcada/'), base)).toBe('inicio');
        expect(abaAtual(p('/troque-por-nativa/'), base)).toBe('inicio');
        expect(abaAtual(p('/planta/pitangueira/'), base)).toBe('inicio');
      });
      it('explorar, favoritos e busca', () => {
        expect(abaAtual(p('/explorar/'), base)).toBe('explorar');
        expect(abaAtual(p('/favoritos/'), base)).toBe('favoritos');
        expect(abaAtual(p('/busca/'), base)).toBe('buscar');
      });
      it('espécie do catálogo → buscar', () => {
        expect(abaAtual(p('/especie/eugenia-uniflora/'), base)).toBe('buscar');
        expect(abaAtual(p('/nome/inga/'), base)).toBe('buscar');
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

describe('ABAS e linksCabecalho (uma lista só para a barra e o cabeçalho)', () => {
  it('a barra tem as quatro abas, nesta ordem', () => {
    expect(ABAS.map((a) => a.id)).toEqual(['inicio', 'explorar', 'favoritos', 'buscar']);
  });
  it('o cabeçalho leva as mesmas abas, menos o Início (a marca já leva para lá)', () => {
    expect(linksCabecalho('/', '/').map((l) => l.rotulo)).toEqual(['Explorar', 'Favoritos', 'Buscar']);
  });
  it('/especie/… marca Buscar no cabeçalho, como na barra', () => {
    const atual = (c: string, base = '/') => linksCabecalho(c, base).filter((l) => l.atual).map((l) => l.id);
    expect(atual('/especie/smilax-lutescens/')).toEqual(['buscar']);
    expect(atual('/plantas/especie/x/', '/plantas/')).toEqual(['buscar']);
    expect(atual('/busca/')).toEqual(['buscar']);
    expect(atual('/explorar/')).toEqual(['explorar']);
    expect(atual('/planta/pitangueira/')).toEqual([]);
    expect(atual('/sobre/')).toEqual([]);
  });
});

describe('cabeçalho grudado só a partir de 64rem (tablet: rola com a página)', () => {
  const ler = (c: string) => readFileSync(new URL(c, import.meta.url), 'utf-8');
  /** O último @media aberto antes de `trecho` (o bloco em que ele está, nestes arquivos rasos). */
  const mediaDe = (fonte: string, trecho: string) => {
    const i = fonte.indexOf(trecho);
    expect(i, trecho).toBeGreaterThan(-1);
    return [...fonte.slice(0, i).matchAll(/@media ([^{]+)\{/g)].at(-1)?.[1].trim();
  };

  it('o script usa 64rem', () => {
    expect(MEDIA_CABECALHO_GRUDADO).toBe('(min-width: 64rem)');
    expect(ler('../src/scripts/cabecalho.ts')).toContain('MEDIA_CABECALHO_GRUDADO');
  });
  it('position: sticky do cabeçalho só em 64rem', () => {
    expect(mediaDe(ler('../src/components/Cabecalho.astro'), 'position: sticky')).toBe(MEDIA_CABECALHO_GRUDADO);
  });
  it('--topo-livre e o scroll-padding de cima só valem onde o cabeçalho gruda', () => {
    expect(mediaDe(ler('../src/styles/tokens.css'), '--topo-livre: var(--cabecalho)')).toBe(MEDIA_CABECALHO_GRUDADO);
    expect(mediaDe(ler('../src/styles/base.css'), 'scroll-padding-top')).toBe(MEDIA_CABECALHO_GRUDADO);
  });
});
