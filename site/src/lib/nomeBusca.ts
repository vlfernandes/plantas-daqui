// O nome digitado na busca tem página própria (/nome/…)? Separado de lib/nomes.ts para não pesar no aparelho.
import { preparar } from './busca';

/** Nome sem acento, com espaço no lugar do hífen → [slug, nome, nº de plantas]. */
export type IndiceNomes = Record<string, [string, string, number]>;

export const indiceDeNomes = (nomes: readonly { slug: string; nome: string; especies: readonly unknown[] }[]): IndiceNomes =>
  Object.fromEntries(nomes.map((n) => [n.slug.replaceAll('-', ' '), [n.slug, n.nome, n.especies.length]]));

/** O nome inteiro, com ou sem acento e hífen; uma palavra só também no plural ("ingás"). */
export function nomeDigitado(texto: string, indice: IndiceNomes): IndiceNomes[string] | null {
  const q = preparar(texto);
  const formas = [q.t, ...(q.ps.length === 1 ? q.ps[0].s : [])];
  return formas.filter((f) => Object.hasOwn(indice, f)).map((f) => indice[f])[0] ?? null;
}
