// Busca de município por nome, no aparelho: sem acento, sem caixa, por prefixo.
import type { Municipio } from './tipos';

const UFS = new Set(
  'AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO'.split(' '),
);

export function normalizar(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’`´]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export type IndiceCidades = { m: Municipio; t: string }[];

export function indexarCidades(lista: readonly Municipio[]): IndiceCidades {
  return lista.map((m) => ({ m, t: normalizar(m.n) }));
}

const ordem = (a: { m: Municipio; t: string }, b: { m: Municipio; t: string }) =>
  a.t.length - b.t.length || a.t.localeCompare(b.t) || a.m.uf.localeCompare(b.m.uf);

/** Começo do nome primeiro (mais curto antes), depois começo de outra palavra. UF no fim filtra. */
export function buscarCidades(indice: IndiceCidades, consulta: string, limite = 8): Municipio[] {
  let q = normalizar(consulta);
  if (!q) return [];
  let uf: string | undefined;
  const partes = q.split(' ');
  const ultima = partes[partes.length - 1].toUpperCase();
  if (partes.length > 1 && UFS.has(ultima)) {
    uf = ultima;
    q = partes.slice(0, -1).join(' ');
  }
  const inicio: IndiceCidades = [];
  const meio: IndiceCidades = [];
  for (const e of indice) {
    if (uf && e.m.uf !== uf) continue;
    if (e.t.startsWith(q)) inicio.push(e);
    else if (e.t.includes(' ' + q)) meio.push(e);
  }
  inicio.sort(ordem);
  meio.sort(ordem);
  return [...inicio, ...meio].slice(0, limite).map((e) => e.m);
}

export function rotuloCidade(m: Pick<Municipio, 'n' | 'uf'>): string {
  return `${m.n} – ${m.uf}`;
}
