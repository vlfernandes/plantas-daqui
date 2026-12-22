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

const FEMININOS: readonly Bioma[] = ['Amazônia', 'Caatinga', 'Mata Atlântica'];

/** "da Amazônia", "do Cerrado": o bioma com a preposição certa. */
export function doBioma(nome: Bioma): string {
  return `${FEMININOS.includes(nome) ? 'da' : 'do'} ${nome}`;
}

/** "na Amazônia", "no Cerrado". */
export function noBioma(nome: Bioma): string {
  return `${FEMININOS.includes(nome) ? 'na' : 'no'} ${nome}`;
}

/** Slug de ?b= → bioma, ou null se não for um dos seis. */
export function biomaPorSlug(slug: string | null | undefined): (typeof BIOMAS)[number] | null {
  return BIOMAS.find((b) => b.slug === slug) ?? null;
}
