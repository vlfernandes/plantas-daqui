// No build: ids das espécies do catálogo de cada bioma (para a busca filtrada por ?b=).
import { BIOMAS, type SlugBioma } from './biomas';
import { codificarIds } from './busca';
import { lerCatalogo } from './catalogo';

let cache: Map<SlugBioma, number[]> | undefined;

/** slug do bioma → ids das espécies, em diferenças (codificarIds). */
export function idsPorBioma(): Map<SlugBioma, number[]> {
  if (!cache) {
    const ids = new Map<string, number[]>(BIOMAS.map((b) => [b.nome, []]));
    for (const e of lerCatalogo()) for (const b of e.biomas) ids.get(b)?.push(e.id);
    cache = new Map(BIOMAS.map((b) => [b.slug, codificarIds(ids.get(b.nome)!)]));
  }
  return cache;
}
