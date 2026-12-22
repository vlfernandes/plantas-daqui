// Ordem do explorar: as não vistas primeiro, cada grupo embaralhado de um jeito estável pela
// semente. A semente e os vistos do começo ficam guardados na entrada do histórico: voltar a ela
// repete a ordem; abrir de novo (link, endereço, recarregar) sorteia outra.
import { textoLuz, textoPorte } from './rotulos';
import type { PlantaResumo } from './tipos';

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
