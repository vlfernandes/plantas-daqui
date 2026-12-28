// Link de uma lista de favoritos: /favoritos/?l=pitangueira,cambuci. Só os slugs vão no endereço.
export const LIMITE_LISTA = 60;

export function lerLista(busca: string): string[] {
  const l = new URLSearchParams(busca).get('l') ?? '';
  return [...new Set(l.split(','))].filter((s) => /^[a-z0-9-]+$/.test(s)).slice(0, LIMITE_LISTA);
}
export const escreverLista = (slugs: readonly string[]): string => `?l=${slugs.slice(0, LIMITE_LISTA).join(',')}`;
