/** Favoritos e vistos guardados só no aparelho (localStorage), com fallback em memória. */

export type Armazenamento = Pick<Storage, 'getItem' | 'setItem'>;

const CHAVE_FAVORITOS = 'plantasdaqui:favoritos';
const CHAVE_VISTOS = 'plantasdaqui:vistos';
/** Texto puro (o slug), lido também pelo script inline do <head> da ficha (layouts/Base.astro). */
export const CHAVE_BIOMA = 'plantasdaqui:bioma';

function armazenamentoPadrao(): Armazenamento | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function criarAparelho(armazenamento: Armazenamento | undefined = armazenamentoPadrao()) {
  const memoria = new Map<string, string[]>();
  // Depois da primeira falha de leitura/escrita, a chave passa a viver só em memória.
  const emMemoria = new Set<string>();

  function ler(chave: string): string[] {
    if (!emMemoria.has(chave) && armazenamento) {
      try {
        const bruto = armazenamento.getItem(chave);
        if (bruto === null) return [];
        const v: unknown = JSON.parse(bruto);
        return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
      } catch (e) {
        if (e instanceof SyntaxError) return [];
        emMemoria.add(chave);
      }
    }
    return [...(memoria.get(chave) ?? [])];
  }

  function gravar(chave: string, lista: string[]): void {
    if (!emMemoria.has(chave) && armazenamento) {
      try {
        armazenamento.setItem(chave, JSON.stringify(lista));
        return;
      } catch {
        emMemoria.add(chave);
      }
    }
    memoria.set(chave, [...lista]);
  }

  return {
    favoritos: () => ler(CHAVE_FAVORITOS),
    vistos: () => ler(CHAVE_VISTOS),
    /** Devolve o novo estado: true = agora é favorita. */
    alternarFavorito(slug: string): boolean {
      const atual = ler(CHAVE_FAVORITOS);
      const ja = atual.includes(slug);
      gravar(CHAVE_FAVORITOS, ja ? atual.filter((s) => s !== slug) : [...atual, slug]);
      return !ja;
    },
    marcarVisto(slug: string): void {
      const atual = ler(CHAVE_VISTOS);
      if (!atual.includes(slug)) gravar(CHAVE_VISTOS, [...atual, slug]);
    },
    /** Bioma (slug) do último lugar mostrado no início ou em /onde/; tinge a ficha aberta direto. */
    lembrarBioma(slug: string): void {
      try {
        armazenamento?.setItem(CHAVE_BIOMA, slug);
      } catch {
        /* sem armazenamento: a ficha fica na tinta neutra */
      }
    },
    biomaLembrado(): string | null {
      try {
        return armazenamento?.getItem(CHAVE_BIOMA) ?? null;
      } catch {
        return null;
      }
    },
  };
}

const padrao = criarAparelho();
export const favoritos = padrao.favoritos;
export const vistos = padrao.vistos;
export const alternarFavorito = padrao.alternarFavorito;
export const marcarVisto = padrao.marcarVisto;
export const lembrarBioma = padrao.lembrarBioma;
