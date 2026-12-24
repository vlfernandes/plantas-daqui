// Calçada: a única fonte, no site, das larguras perguntadas e do texto do selo.
// A regra em si não é reimplementada: vem pronta do exportador (nativas/ficha.py::passa_calcada)
// em calcada_fio_ok e calcada_largura_min.
import type { PlantaResumo } from './tipos';

export type Calcada = { temFio: boolean; largura: number };
type CamposCalcada = Pick<PlantaResumo, 'calcada_fio_ok' | 'calcada_largura_min'>;

/** Menor largura de calçada em que alguma árvore cabe (m). */
export const LARGURA_MIN_CALCADA_M = 1.9;
/** A partir desta largura (sem fio), cabe médio porte; a partir da outra, grande porte (m). */
export const LARGURA_MEDIO_M = 3;
export const LARGURA_GRANDE_M = 5;
/** Altura adulta máxima de pequeno e de médio porte (m). Só para o texto da regra: o filtro usa os
 *  campos pré-calculados. Conferidos contra nativas/ficha.py em tests/calcada.test.ts. */
export const PORTE_PEQUENO_M = 5;
export const PORTE_MEDIO_M = 10;
/** 1.9 → "1,90"; 3 → "3". */
export const metros = (m: number) => m.toLocaleString('pt-BR', { minimumFractionDigits: m % 1 ? 2 : 0 });
/** Faixas de largura perguntadas, pelo valor que representa cada uma (m). */
export const LARGURAS: readonly number[] = [1.5, LARGURA_MIN_CALCADA_M, LARGURA_MEDIO_M, LARGURA_GRANDE_M];
export const FAIXAS_LARGURA: Readonly<Record<number, string>> = {
  [LARGURAS[0]]: `menos de ${metros(LARGURA_MIN_CALCADA_M)} m`,
  [LARGURA_MIN_CALCADA_M]: `${metros(LARGURA_MIN_CALCADA_M)} a ${metros(LARGURA_MEDIO_M)} m`,
  [LARGURA_MEDIO_M]: `${metros(LARGURA_MEDIO_M)} a ${metros(LARGURA_GRANDE_M)} m`,
  [LARGURA_GRANDE_M]: `${metros(LARGURA_GRANDE_M)} m ou mais`,
};

/** Opções de largura do formulário de camadas (valor da URL e rótulo), todas aceitas por lerFiltro. */
export const opcoesLargura = (): { valor: string; texto: string }[] =>
  LARGURAS.map((w) => {
    const faixa = FAIXAS_LARGURA[w] ?? `${metros(w)} m`;
    return { valor: String(w), texto: faixa.charAt(0).toUpperCase() + faixa.slice(1) };
  });

/** As mesmas faixas sem a unidade, para os botões estreitos (a pergunta já diz "em metros"). */
export const LARGURA_CURTA: Readonly<Record<string, string>> = {
  [LARGURAS[0]]: `menos de ${metros(LARGURA_MIN_CALCADA_M)}`,
  [LARGURA_MIN_CALCADA_M]: `${metros(LARGURA_MIN_CALCADA_M)} a ${metros(LARGURA_MEDIO_M)}`,
  [LARGURA_MEDIO_M]: `${metros(LARGURA_MEDIO_M)} a ${metros(LARGURA_GRANDE_M)}`,
  [LARGURA_GRANDE_M]: `${metros(LARGURA_GRANDE_M)} ou mais`,
};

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

/** A regra da calçada em frases simples, com os números das constantes acima (ficha da planta). */
export function textoRegraCalcada(): string[] {
  const f = FAIXAS_LARGURA;
  return [
    `Calçada com ${f[LARGURAS[0]]}: nenhuma árvore.`,
    `Com fio de luz em cima, ou calçada de ${f[LARGURA_MIN_CALCADA_M]}: só pequeno porte (até ${metros(PORTE_PEQUENO_M)} m).`,
    `Sem fio, calçada de ${f[LARGURA_MEDIO_M]}: até médio porte (até ${metros(PORTE_MEDIO_M)} m).`,
    `Sem fio, calçada de ${f[LARGURA_GRANDE_M]}: grande porte também.`,
  ];
}
