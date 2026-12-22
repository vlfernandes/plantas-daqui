import type { Bioma, PlantaResumo } from './tipos';

/** Curadas que ocorrem na UF e no bioma; mantém a ordem da entrada (já ordenada por fauna). */
export function plantasDaRegiao<T extends Pick<PlantaResumo, 'estados' | 'biomas'>>(
  curadas: readonly T[],
  uf: string,
  bioma: Bioma,
): T[] {
  return curadas.filter((p) => p.estados.includes(uf) && p.biomas.includes(bioma));
}
