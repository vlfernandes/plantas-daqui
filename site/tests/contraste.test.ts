import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const BIOMAS = ['amazonia', 'caatinga', 'cerrado', 'mata-atlantica', 'pampa', 'pantanal'] as const;

const css = readFileSync(
  fileURLToPath(new URL('../src/styles/tokens.css', import.meta.url)),
  'utf8',
);

/** Corpo do primeiro bloco cujo seletor bate exatamente com `seletor`. */
function bloco(seletor: string): string {
  const esc = seletor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = css.match(new RegExp(`${esc}\\s*\\{([^}]*)\\}`));
  if (!m) throw new Error(`bloco ${seletor} não encontrado em tokens.css`);
  return m[1];
}

function variavel(corpo: string, nome: string): string {
  const m = corpo.match(new RegExp(`--${nome}\\s*:\\s*(#[0-9a-fA-F]{6})\\s*;`));
  if (!m) throw new Error(`--${nome} (hex de 6 dígitos) não encontrado`);
  return m[1];
}

// WCAG 2.x: luminância relativa e razão de contraste.
function canal(c8: number): number {
  const c = c8 / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
function luminancia(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}
function contraste(a: string, b: string): number {
  const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

describe('função de contraste', () => {
  it('bate com os valores de referência da WCAG', () => {
    expect(contraste('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contraste('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
  });
});

describe('paleta dos biomas (AA, ≥ 4,5:1)', () => {
  const raiz = bloco(':root');
  const papel = variavel(raiz, 'papel');
  const tinta = variavel(raiz, 'tinta');

  it('tinta e tinta suave sobre o papel', () => {
    expect(contraste(tinta, papel)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(variavel(raiz, 'tinta-suave'), papel)).toBeGreaterThanOrEqual(4.5);
  });

  it('selo de ameaçada: papel claro sobre tinta', () => {
    expect(contraste(variavel(raiz, 'papel-claro'), tinta)).toBeGreaterThanOrEqual(4.5);
  });

  for (const b of BIOMAS) {
    describe(b, () => {
      const corpo = bloco(`[data-bioma="${b}"]`);
      const forte = variavel(corpo, 'bioma-forte');
      const claro = variavel(corpo, 'bioma-claro');
      variavel(corpo, 'bioma');

      it('texto (tinta) sobre --bioma-claro', () => {
        expect(contraste(tinta, claro)).toBeGreaterThanOrEqual(4.5);
      });
      it('texto branco sobre --bioma-forte', () => {
        expect(contraste('#ffffff', forte)).toBeGreaterThanOrEqual(4.5);
      });
      it('--bioma-forte sobre o papel', () => {
        expect(contraste(forte, papel)).toBeGreaterThanOrEqual(4.5);
      });
    });
  }
});

// Anel de foco (3 px de --bioma-forte, como em base.css) e opção ativa do combobox:
// contraste de componente de interface ≥ 3:1 contra todas as cores vizinhas.
describe('indicadores de foco (≥ 3:1)', () => {
  const raiz = bloco(':root');
  const papel = variavel(raiz, 'papel');
  const papelClaro = variavel(raiz, 'papel-claro');
  const escopos: [string, string][] = [
    ['neutro', raiz],
    ...BIOMAS.map((b): [string, string] => [b, bloco(`[data-bioma="${b}"]`)]),
  ];
  for (const [nome, corpo] of escopos) {
    const forte = variavel(corpo, 'bioma-forte');
    const claro = variavel(corpo, 'bioma-claro');
    it(`${nome}: --bioma-forte contra papel, papel claro e --bioma-claro`, () => {
      expect(contraste(forte, papel)).toBeGreaterThanOrEqual(3);
      expect(contraste(forte, papelClaro)).toBeGreaterThanOrEqual(3);
      expect(contraste(forte, claro)).toBeGreaterThanOrEqual(3);
    });
  }
  it('o halo antigo (--bioma-claro sobre papel claro) não serve de foco', () => {
    for (const [, corpo] of escopos) {
      expect(contraste(variavel(corpo, 'bioma-claro'), papelClaro)).toBeLessThan(3);
    }
  });
});
