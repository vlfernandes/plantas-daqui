import { describe, expect, it } from 'vitest';
import { FAIXAS_LARGURA, LARGURA_MIN_CALCADA_M, LARGURAS, metros, textoSeloCalcada } from '../src/lib/calcada';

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
