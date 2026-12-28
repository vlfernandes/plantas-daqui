// Ida e volta entre uma lista e a ficha. No clique, a lista guarda de onde a pessoa saiu e em que altura
// da tela estava a planta; a ficha usa isso no "Voltar à lista" e a lista, para reabrir no mesmo ponto.
// (O Astro repõe a rolagem antes de a lista existir, por isso ela se perde sem esta marca.)

export const CHAVE_VOLTAR = 'plantasdaqui:voltar';

export type Marca = {
  /** Endereço da lista. */
  de: string;
  /** Caminho da ficha aberta. */
  para: string;
  /** Distância da linha tocada até o alto da tela. */
  topo: number;
  /** Posição da lista no histórico: distingue voltar de visitar de novo. */
  indice?: number;
};

/** O endereço sem a âncora: a lista reescreve o endereço ao abrir e a âncora se perde. */
const semAncora = (u: string) => u.split('#')[0];

/** Quantas entradas do histórico separam a ficha da lista (negativo), ou null se não dá para saber. */
export function passosAteALista(marca: Partial<Marca>, indice: number | undefined): number | null {
  if (marca.indice === undefined || indice === undefined || indice <= marca.indice) return null;
  return marca.indice - indice;
}

export function alturaDaVolta(texto: string | null, aqui: string, indice: number | undefined): Pick<Marca, 'para' | 'topo'> | null {
  let m: Partial<Marca> | null;
  try {
    m = JSON.parse(texto || 'null');
  } catch {
    return null;
  }
  if (!m || indice === undefined || m.indice !== indice || semAncora(m.de ?? '') !== semAncora(aqui)) return null;
  if (typeof m.para !== 'string' || typeof m.topo !== 'number') return null;
  return { para: m.para, topo: m.topo };
}

export const indiceAtual = (): number | undefined => (history.state as { index?: number } | null)?.index;

/** Chamar no clique da linha. */
export function marcarSaida(a: HTMLAnchorElement): void {
  const marca: Marca = { de: location.href, para: a.pathname, topo: a.getBoundingClientRect().top, indice: indiceAtual() };
  try {
    sessionStorage.setItem(CHAVE_VOLTAR, JSON.stringify(marca));
  } catch {
    /* sem sessionStorage: a ficha usa o referrer */
  }
}

/** Chamar uma vez, depois de a lista desenhar: se a pessoa voltou da ficha, a planta fica onde estava. */
export function reporPosicao(lista: HTMLElement, links = '[data-l-link]'): void {
  let texto: string | null = null;
  try {
    texto = sessionStorage.getItem(CHAVE_VOLTAR);
  } catch {
    return;
  }
  const v = alturaDaVolta(texto, location.href, indiceAtual());
  if (!v) return;
  const a = [...lista.querySelectorAll<HTMLAnchorElement>(links)].find((x) => x.pathname === v.para);
  if (!a) return;
  a.focus({ preventScroll: true }); // quem usa teclado continua da planta que abriu
  scrollBy({ top: a.getBoundingClientRect().top - v.topo, behavior: 'instant' });
}
