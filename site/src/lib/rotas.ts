/** Prefixa o caminho com a base do site (BASE_URL), sem barras duplicadas. */
export function url(caminho: string, base: string = import.meta.env.BASE_URL): string {
  const b = base.replace(/\/+$/, '');
  const c = caminho.replace(/^\/+/, '');
  return `${b}/${c}`;
}
