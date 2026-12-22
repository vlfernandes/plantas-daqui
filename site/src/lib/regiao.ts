import type { Bioma, PlantaResumo } from './tipos';
import { slugBioma } from './biomas';

/** Curadas que ocorrem na UF e no bioma; mantém a ordem da entrada (já ordenada por fauna). */
export function plantasDaRegiao<T extends Pick<PlantaResumo, 'estados' | 'biomas'>>(
  curadas: readonly T[],
  uf: string,
  bioma: Bioma,
): T[] {
  return curadas.filter((p) => p.estados.includes(uf) && p.biomas.includes(bioma));
}

/** Bioma mostrado: o do parâmetro (slug) se for um dos biomas do município; senão o predominante. */
export function biomaEscolhido(biomas: readonly Bioma[], slug: string | null): Bioma | null {
  return biomas.find((b) => slugBioma(b) === slug) ?? biomas[0] ?? null;
}
