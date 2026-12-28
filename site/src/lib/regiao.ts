import type { Bioma, Municipio, PlantaResumo } from './tipos';
import { BIOMAS, slugBioma } from './biomas';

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

/** Biomas presentes em cada UF, tirados da malha de municípios (calculado no build). */
export function biomasPorUf(municipios: readonly Pick<Municipio, 'uf' | 'b'>[]): Record<string, Bioma[]> {
  const conjuntos = new Map<string, Set<Bioma>>();
  for (const m of municipios) {
    const c = conjuntos.get(m.uf) ?? new Set<Bioma>();
    for (const b of m.b) c.add(b);
    conjuntos.set(m.uf, c);
  }
  const ordem = BIOMAS.map((b) => b.nome);
  return Object.fromEntries(
    [...conjuntos].sort(([a], [b]) => a.localeCompare(b)).map(([uf, c]) => [uf, ordem.filter((b) => c.has(b))]),
  );
}

export type RegiaoSeparada<T> = {
  /** No estado da pessoa, a planta só pode estar neste bioma: estado e bioma valem juntos. */
  confirmadas: T[];
  /** A Flora lista o estado e o bioma, mas a planta também ocorre em outro bioma do estado. */
  outras: T[];
};

/**
 * A Flora e Funga dá estados e biomas em listas separadas: "ocorre em PR" e "ocorre na Mata
 * Atlântica" não garantem que ocorra na Mata Atlântica do PR (o pequizeiro do PR é dos encraves de
 * cerrado). A planta é confirmada para a região quando, entre os biomas presentes na UF, o único
 * em que ela ocorre é o bioma escolhido. Mantém a ordem de entrada (fauna) dentro de cada grupo.
 */
export function separarConfirmadas<T extends Pick<PlantaResumo, 'biomas'>>(
  plantas: readonly T[],
  bioma: Bioma,
  biomasDaUf: readonly Bioma[] | undefined,
): RegiaoSeparada<T> {
  const confirmadas: T[] = [];
  const outras: T[] = [];
  for (const p of plantas) {
    const naUf = biomasDaUf ? p.biomas.filter((b) => biomasDaUf.includes(b)) : [];
    (naUf.length === 1 && naUf[0] === bioma ? confirmadas : outras).push(p);
  }
  return { confirmadas, outras };
}

/** Plantas da região com as confirmadas primeiro; `confirmadas` diz onde começa o segundo grupo. */
export function ordenarRegiao<T extends Pick<PlantaResumo, 'estados' | 'biomas'>>(
  curadas: readonly T[],
  uf: string,
  bioma: Bioma,
  biomasDaUf: readonly Bioma[] | undefined,
): { lista: T[]; confirmadas: number } {
  const s = separarConfirmadas(plantasDaRegiao(curadas, uf, bioma), bioma, biomasDaUf);
  return { lista: [...s.confirmadas, ...s.outras], confirmadas: s.confirmadas.length };
}

/**
 * Quantas plantas cada região tem, por UF e bioma, calculado no build: o número do botão do início é o
 * mesmo total da lista de /onde/, sem o celular baixar as plantas para contar (50 pares, ~1 KB).
 */
export function contagensPorRegiao<T extends Pick<PlantaResumo, 'estados' | 'biomas'>>(
  curadas: readonly T[],
  ufBiomas: Record<string, Bioma[]>,
): Record<string, Partial<Record<Bioma, number>>> {
  return Object.fromEntries(
    Object.entries(ufBiomas).map(([uf, biomas]) => [
      uf,
      Object.fromEntries(biomas.map((b) => [b, ordenarRegiao(curadas, uf, b, biomas).lista.length])),
    ]),
  );
}

/** Título honesto do segundo grupo da lista. */
export const TEXTO_OUTRAS = 'Também são nativas do seu estado e deste bioma, mas falta confirmar se nascem na sua região';
