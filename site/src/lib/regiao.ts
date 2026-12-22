import type { Bioma, PlantaResumo } from './tipos';

/** Curadas que ocorrem na UF e no bioma; mantém a ordem da entrada (já ordenada por fauna). */
export function plantasDaRegiao(curadas: readonly PlantaResumo[], uf: string, bioma: Bioma): PlantaResumo[] {
  return curadas.filter((p) => p.estados.includes(uf) && p.biomas.includes(bioma));
}
