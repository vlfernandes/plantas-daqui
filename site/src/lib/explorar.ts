// Ordem do explorar: as não vistas primeiro, cada grupo embaralhado de um jeito estável pela
// semente (guardada na sessão, para a ordem não pular a cada volta à página).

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
