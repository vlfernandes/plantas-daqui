import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  FAIXAS_LARGURA,
  LARGURA_GRANDE_M,
  LARGURA_MEDIO_M,
  LARGURA_MIN_CALCADA_M,
  LARGURAS,
  metros,
  PORTE_MEDIO_M,
  PORTE_PEQUENO_M,
  textoRegraCalcada,
  textoSeloCalcada,
} from '../src/lib/calcada';

const p = (calcada_fio_ok: boolean, calcada_largura_min: number | null) => ({ calcada_fio_ok, calcada_largura_min });

describe('constantes da calçada (uma só fonte)', () => {
  it('piso de 1,90 m e as quatro faixas perguntadas', () => {
    expect(LARGURA_MIN_CALCADA_M).toBe(1.9);
    expect(LARGURAS).toEqual([1.5, 1.9, 3, 5]);
    expect(FAIXAS_LARGURA).toEqual({ 1.5: 'menos de 1,90 m', 1.9: '1,90 a 3 m', 3: '3 a 5 m', 5: '5 m ou mais' });
    expect(metros(1.9)).toBe('1,90');
    expect(metros(3)).toBe('3');
  });
});

describe('textoSeloCalcada', () => {
  it('camada desligada, passa com fio: diz o fio e o piso de 1,90 m', () => {
    expect(textoSeloCalcada(p(true, 1.9))).toEqual({
      curto: 'calçada c/ fio ≥ 1,90 m',
      completo: 'Pode ir na calçada com fio, se ela tiver 1,90 m ou mais de largura',
    });
  });
  it('camada desligada, só sem fio: diz a largura mínima (nunca abaixo de 1,90 m)', () => {
    expect(textoSeloCalcada(p(false, 3))).toEqual({
      curto: 'calçada s/ fio ≥ 3 m',
      completo: 'Pode ir na calçada sem fio, se ela tiver 3 m ou mais de largura',
    });
    expect(textoSeloCalcada(p(false, 5))?.curto).toBe('calçada s/ fio ≥ 5 m');
    expect(textoSeloCalcada(p(false, 1.9))?.curto).toBe('calçada s/ fio ≥ 1,90 m');
    expect(textoSeloCalcada(p(false, 1))?.curto).toBe('calçada s/ fio ≥ 1,90 m');
  });
  it('sem dado de calçada: nenhum selo', () => {
    expect(textoSeloCalcada(p(false, null))).toBeNull();
  });
  it('camada ligada: selo só para quem passa nas respostas, dizendo a calçada da pessoa', () => {
    expect(textoSeloCalcada(p(false, 3), { temFio: false, largura: 3 })).toEqual({
      curto: 'cabe na sua calçada',
      completo: 'Cabe na sua calçada: sem fio, 3 a 5 m',
    });
    expect(textoSeloCalcada(p(true, 1.9), { temFio: true, largura: 5 })?.completo).toBe('Cabe na sua calçada: com fio, 5 m ou mais');
    expect(textoSeloCalcada(p(false, 5), { temFio: false, largura: 3 })).toBeNull();
    expect(textoSeloCalcada(p(false, 1.9), { temFio: true, largura: 3 })).toBeNull();
    expect(textoSeloCalcada(p(true, 1.9), { temFio: true, largura: 1.5 })).toBeNull();
  });
});

describe('regra da calçada em palavras (sem números repetidos fora de calcada.ts)', () => {
  it('as constantes de texto batem com nativas/ficha.py (a regra de verdade)', () => {
    const py = readFileSync(new URL('../../nativas/ficha.py', import.meta.url), 'utf8');
    const num = (nome: string) => Number(new RegExp(`^${nome} = ([\\d.]+)`, 'm').exec(py)?.[1]);
    expect(PORTE_PEQUENO_M).toBe(num('PORTE_PEQUENO_M'));
    expect(PORTE_MEDIO_M).toBe(num('PORTE_MEDIO_M'));
    expect(LARGURA_MIN_CALCADA_M).toBe(num('LARGURA_MIN_CALCADA_M'));
    expect(LARGURA_MEDIO_M).toBe(num('LARGURA_MEDIO_M'));
    expect(LARGURA_GRANDE_M).toBe(num('LARGURA_GRANDE_M'));
    expect(LARGURAS).toEqual([1.5, LARGURA_MIN_CALCADA_M, LARGURA_MEDIO_M, LARGURA_GRANDE_M]);
  });
  it('frases da regra, montadas das faixas e dos portes', () => {
    expect(textoRegraCalcada()).toEqual([
      'Calçada com menos de 1,90 m: nenhuma árvore.',
      'Com fio de luz em cima, ou calçada de 1,90 a 3 m: só pequeno porte (até 5 m).',
      'Sem fio, calçada de 3 a 5 m: até médio porte (até 10 m).',
      'Sem fio, calçada de 5 m ou mais: grande porte também.',
    ]);
  });
});

describe('opcoesLargura (formulário de camadas)', () => {
  it('toda opção é aceita por lerFiltro e volta como a mesma largura', async () => {
    const { lerFiltro } = await import('../src/lib/filtros');
    const { opcoesLargura, LARGURAS } = await import('../src/lib/calcada');
    const ops = opcoesLargura();
    expect(ops).toHaveLength(LARGURAS.length);
    for (const o of ops) {
      const r = lerFiltro(`fio-sim,largura-${o.valor}`);
      expect(r.largura, o.valor).toBe(Number(o.valor));
      expect(r.camadas.calcada).toBeDefined();
      expect(o.texto).toMatch(/^[A-ZÀ-Ú0-9]/);
    }
  });
});
