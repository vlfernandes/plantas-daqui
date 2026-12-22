// Calçada: a única fonte, no site, das larguras perguntadas e do texto do selo.
// A regra em si não é reimplementada: vem pronta do exportador (nativas/ficha.py::passa_calcada)
// em calcada_fio_ok e calcada_largura_min.
import type { PlantaResumo } from './tipos';

export type Calcada = { temFio: boolean; largura: number };
type CamposCalcada = Pick<PlantaResumo, 'calcada_fio_ok' | 'calcada_largura_min'>;

/** Menor largura de calçada em que alguma árvore cabe (m). */
export const LARGURA_MIN_CALCADA_M = 1.9;
/** Faixas de largura perguntadas, pelo valor que representa cada uma (m). */
export const LARGURAS: readonly number[] = [1.5, LARGURA_MIN_CALCADA_M, 3, 5];
export const FAIXAS_LARGURA: Readonly<Record<number, string>> = {
  1.5: 'menos de 1,90 m',
  [LARGURA_MIN_CALCADA_M]: '1,90 a 3 m',
  3: '3 a 5 m',
  5: '5 m ou mais',
};

/** 1.9 → "1,90"; 3 → "3". */
export const metros = (m: number) => m.toLocaleString('pt-BR', { minimumFractionDigits: m % 1 ? 2 : 0 });

/** largura ≥ 1,90 e (com fio: calcada_fio_ok; sem fio: largura ≥ calcada_largura_min). */
export function passaCalcada(p: CamposCalcada, c: Calcada): boolean {
  if (c.largura < LARGURA_MIN_CALCADA_M) return false;
  if (c.temFio) return p.calcada_fio_ok;
  return p.calcada_largura_min !== null && c.largura >= p.calcada_largura_min;
}

/**
 * Texto do selo de calçada, sempre com a condição (nunca um "serve para calçada" solto).
 * Com a camada ligada: só para quem cabe na calçada respondida. `curto` é o visível,
 * `completo` o do leitor de tela e da dica — o mesmo sentido.
 */
export function textoSeloCalcada(p: CamposCalcada, camada?: Calcada): { curto: string; completo: string } | null {
  if (camada) {
    if (!passaCalcada(p, camada)) return null;
    const faixa = FAIXAS_LARGURA[camada.largura] ?? `${metros(camada.largura)} m`;
    return { curto: 'cabe na sua calçada', completo: `Cabe na sua calçada: ${camada.temFio ? 'com fio' : 'sem fio'}, ${faixa}` };
  }
  if (p.calcada_fio_ok) {
    const w = metros(LARGURA_MIN_CALCADA_M);
    return {
      curto: `calçada c/ fio ≥ ${w} m`,
      completo: `Pode ir na calçada com fio, se ela tiver ${w} m ou mais de largura`,
    };
  }
  if (p.calcada_largura_min === null) return null;
  const w = metros(Math.max(LARGURA_MIN_CALCADA_M, p.calcada_largura_min));
  return {
    curto: `calçada s/ fio ≥ ${w} m`,
    completo: `Pode ir na calçada sem fio, se ela tiver ${w} m ou mais de largura`,
  };
}
