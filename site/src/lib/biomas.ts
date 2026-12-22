import type { Bioma } from './tipos';

export type SlugBioma = 'amazonia' | 'caatinga' | 'cerrado' | 'mata-atlantica' | 'pampa' | 'pantanal';

/** Os seis biomas na ordem da legenda; o slug é o valor de `data-bioma` (cores em styles/tokens.css). */
export const BIOMAS: readonly { nome: Bioma; slug: SlugBioma }[] = [
  { nome: 'Amazônia', slug: 'amazonia' },
  { nome: 'Caatinga', slug: 'caatinga' },
  { nome: 'Cerrado', slug: 'cerrado' },
  { nome: 'Mata Atlântica', slug: 'mata-atlantica' },
  { nome: 'Pampa', slug: 'pampa' },
  { nome: 'Pantanal', slug: 'pantanal' },
];

export function slugBioma(nome: Bioma): SlugBioma {
  const b = BIOMAS.find((x) => x.nome === nome);
  if (!b) throw new Error(`bioma desconhecido: ${nome}`);
  return b.slug;
}
