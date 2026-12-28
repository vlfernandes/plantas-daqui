// Ordem do explorar: as não vistas primeiro, cada grupo embaralhado de um jeito estável pela
// semente. A semente e os vistos do começo ficam guardados na entrada do histórico: voltar a ela
// repete a ordem; abrir de novo (link, endereço, recarregar) sorteia outra.
import { BIOMAS } from './biomas';
import { compactarFoto, type FotoVista } from './galeria';
import { textoLuz, textoPorte } from './rotulos';
import { SELO_BRASIL, SELO_ESPINHOS, SELO_RAPIDO, seloAmeacada, seloCuidado, type SeloTexto } from './selos';
import type { Foto, PlantaResumo } from './tipos';

/** Gerador pseudoaleatório pequeno e determinístico (mulberry32). */
function aleatorio(semente: number): () => number {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Embaralha por uma chave fixa por planta (semente + slug): tirar uma planta não mexe nas outras. */
function embaralhar<T extends { slug: string }>(lista: T[], semente: number): T[] {
  const chave = new Map<string, number>();
  for (const p of lista) {
    let h = semente >>> 0;
    for (const c of p.slug) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
    chave.set(p.slug, aleatorio(h)());
  }
  return [...lista].sort((a, b) => chave.get(a.slug)! - chave.get(b.slug)! || (a.slug < b.slug ? -1 : 1));
}

export function ordemExplorar<T extends { slug: string }>(curadas: readonly T[], vistos: readonly string[], semente: number): T[] {
  const ja = new Set(vistos);
  const novas = curadas.filter((p) => !ja.has(p.slug));
  const vistas = curadas.filter((p) => ja.has(p.slug));
  return [...embaralhar(novas, semente), ...embaralhar(vistas, semente)];
}

/** Semente nova de 32 bits (> 0). */
export function novaSemente(rand: () => number = Math.random): number {
  return Math.floor(rand() * 0xfffffffe) + 1;
}

export type SessaoExplorar = { semente: number; vistos: string[]; nova: boolean };

/** A sessão guardada, se for válida; senão uma nova, com os vistos de agora (nova: true). */
export function sessaoExplorar(guardada: unknown, vistosAgora: string[], rand: () => number = Math.random): SessaoExplorar {
  if (guardada && typeof guardada === 'object' && !Array.isArray(guardada)) {
    const { semente, vistos } = guardada as { semente?: unknown; vistos?: unknown };
    if (
      typeof semente === 'number' &&
      Number.isInteger(semente) &&
      semente > 0 &&
      Array.isArray(vistos) &&
      vistos.every((v) => typeof v === 'string')
    ) {
      return { semente, vistos: [...vistos], nova: false };
    }
  }
  return { semente: novaSemente(rand), vistos: [...vistosAgora], nova: true };
}

/** Quantos selos cabem no cartão sem encolher a foto em 360x640; o resto está na ficha. */
export const LIMITE_SELOS = 4;

/** Selos fixos do cartão, pelo código de uma letra. Porte e luz levam o valor junto: "p3.5", "lsm". */
const FIXOS: Record<string, SeloTexto> = {
  e: SELO_ESPINHOS,
  b: { ...SELO_BRASIL, curto: 'só no Brasil' },
  r: SELO_RAPIDO,
  f: { simbolo: 'selo-fruta', curto: 'fruta comestível', completo: 'Fruta comestível' },
  m: { simbolo: 'selo-abelhas', curto: 'abelhas', completo: 'Atrai abelhas' },
  a: { simbolo: 'selo-aves', curto: 'aves', completo: 'Atrai aves' },
  v: { simbolo: 'ficha-vaso', curto: 'vaso', completo: 'Pode ir em vaso' },
  o: { simbolo: 'ficha-borboletas', curto: 'borboletas', completo: 'Atrai borboletas' },
};
const LUZ: Record<string, string> = { s: 'sol_pleno', m: 'meia_sombra', o: 'sombra' };
const letraLuz = (luz: string) => Object.keys(LUZ).find((k) => LUZ[k] === luz) ?? '';

/**
 * Selos do cartão em códigos ("VU b r f m"), só o que é verdadeiro no resumo. Vão os primeiros
 * LIMITE_SELOS, nesta ordem; a categoria de ameaça tem lugar próprio no cartão e não conta.
 */
export function selosExplorar(p: PlantaResumo): string {
  const s = [
    p.cuidado.length > 0 && `c${p.cuidado.map((x) => (x === 'pessoas' ? 'g' : 't')).join('')}`,
    p.espinhos && 'e',
    p.endemica && 'b',
    p.cresce_rapido && 'r',
    p.frutifera === true && 'f',
    p.abelhas && 'm',
    p.aves && 'a',
    p.porte_m !== null && `p${p.porte_m}`,
    !!p.luz?.length && `l${p.luz.map(letraLuz).join('')}`,
    (p.vaso_ou_chao === 'vaso' || p.vaso_ou_chao === 'ambos') && 'v',
    p.borboletas && 'o',
  ].filter((x): x is string => Boolean(x));
  return [...(p.ameacada ? [p.ameacada] : []), ...s.slice(0, LIMITE_SELOS)].join(' ');
}

function abrirSelo(codigo: string): SeloTexto {
  if (codigo[0] === 'c') return seloCuidado([...codigo.slice(1)].map((k) => (k === 'g' ? 'pessoas' : 'pets')))!;
  if (codigo[0] === 'p') {
    const curto = textoPorte(Number(codigo.slice(1)));
    return { simbolo: 'ficha-porte', curto, completo: `Porte: ${curto}` };
  }
  if (codigo[0] === 'l') {
    const curto = textoLuz([...codigo.slice(1)].map((k) => LUZ[k]));
    return { simbolo: 'ficha-luz', curto, completo: `Luz: ${curto}` };
  }
  return FIXOS[codigo];
}

/** Os códigos de `selosExplorar` de volta em ícone e texto. */
export function abrirSelos(codigos: string): { ameaca: SeloTexto | null; selos: SeloTexto[] } {
  const lista = codigos ? codigos.split(' ') : [];
  const ameacada = /^[A-Z]/.test(lista[0] ?? '');
  return { ameaca: ameacada ? seloAmeacada(lista[0]) : null, selos: lista.slice(ameacada ? 1 : 0).map(abrirSelo) };
}

/** O que um cartão do explorar mostra, já em texto: vai dentro da página e a ilha monta o cartão. */
export type CartaoExplorar = {
  slug: string;
  nome: string;
  cientifico: string;
  /** A principal primeiro; vazio sem foto. Cada uma em uma linha (lib/galeria.ts::abrirFoto). */
  fotos: (string | FotoVista)[];
  /** Slugs, na ordem dos biomas do site. */
  biomas: string[];
  estados: string;
  /** Códigos: ver selosExplorar e abrirSelos. */
  selos: string;
};

export function cartaoExplorar(p: PlantaResumo, fotos: readonly Foto[] = []): CartaoExplorar {
  const todas = fotos.length ? fotos : p.foto ? [p.foto] : [];
  return {
    slug: p.slug,
    nome: p.popular,
    cientifico: p.cientifico,
    fotos: todas.map(compactarFoto),
    biomas: BIOMAS.filter((b) => p.biomas.includes(b.nome)).map((b) => b.slug),
    estados: p.estados.length <= 6 ? [...p.estados].sort().join(' · ') : `em ${p.estados.length} estados`,
    selos: selosExplorar(p),
  };
}

/** Quantos cartões entram de cada vez: a página inteira (348 plantas) travava o celular ao trocar de aba. */
export const LOTE_EXPLORAR = 6;

/** Quantos cartões montar ao abrir: um lote, ou os que já estavam montados quando se volta à página. */
export function quantosMontar(guardado: unknown, total: number): number {
  const n = typeof guardado === 'number' && Number.isInteger(guardado) ? guardado : 0;
  return Math.min(total, Math.max(LOTE_EXPLORAR, n));
}
