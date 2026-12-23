// Ordem do explorar: as não vistas primeiro, cada grupo embaralhado de um jeito estável pela
// semente. A semente e os vistos do começo ficam guardados na entrada do histórico: voltar a ela
// repete a ordem; abrir de novo (link, endereço, recarregar) sorteia outra.
import { BIOMAS } from './biomas';
import { compactarFoto, type FotoVista } from './galeria';
import { textoLuz, textoPorte } from './rotulos';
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

/** Selo do cartão: id do <symbol> (Selos.astro / SimbolosFicha.astro), texto curto e por extenso. */
export type SeloExplorar = { simbolo: string; curto: string; completo: string };

/** Selos do cartão do explorar: só o que é verdadeiro no resumo (nada de "sem dados" aqui). */
export function selosExplorar(p: PlantaResumo): SeloExplorar[] {
  const s: (SeloExplorar | false)[] = [
    p.frutifera === true && { simbolo: 'selo-fruta', curto: 'fruta comestível', completo: 'Fruta comestível' },
    p.abelhas && { simbolo: 'selo-abelhas', curto: 'abelhas', completo: 'Atrai abelhas' },
    p.aves && { simbolo: 'selo-aves', curto: 'aves', completo: 'Atrai aves' },
    p.borboletas && { simbolo: 'ficha-borboletas', curto: 'borboletas', completo: 'Atrai borboletas' },
    p.porte_m !== null && { simbolo: 'ficha-porte', curto: textoPorte(p.porte_m), completo: `Porte: ${textoPorte(p.porte_m)}` },
    !!p.luz?.length && { simbolo: 'ficha-luz', curto: textoLuz(p.luz), completo: `Luz: ${textoLuz(p.luz)}` },
    (p.vaso_ou_chao === 'vaso' || p.vaso_ou_chao === 'ambos') && {
      simbolo: 'ficha-vaso',
      curto: 'vaso',
      completo: 'Pode ir em vaso',
    },
  ];
  return s.filter((x): x is SeloExplorar => Boolean(x));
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
  selos: SeloExplorar[];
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
