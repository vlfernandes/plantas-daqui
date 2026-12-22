/** Navegação: qual aba da barra do celular está ativa e quando o cabeçalho do computador some. */

export type Aba = 'inicio' | 'explorar' | 'favoritos' | 'buscar';

/**
 * Aba da barra que corresponde ao caminho. `/onde/` e `/planta/…` pertencem ao Início (vêm do
 * lugar da pessoa); `/especie/…` pertence à Busca (o catálogo só se alcança por ela).
 * Rotas sem aba (Sobre, 404) e caminhos fora da base → null.
 */
export function abaAtual(pathname: string, base: string): Aba | null {
  const b = base.replace(/\/+$/, '');
  const p = pathname.replace(/\/+$/, '');
  if (b && p !== b && !p.startsWith(`${b}/`)) return null;
  const primeiro = p.slice(b.length).replace(/^\/+/, '').split('/')[0];
  switch (primeiro) {
    case '':
    case 'index.html':
    case 'onde':
    case 'planta':
      return 'inicio';
    case 'explorar':
      return 'explorar';
    case 'favoritos':
      return 'favoritos';
    case 'busca':
    case 'especie':
      return 'buscar';
    default:
      return null;
  }
}

/**
 * Decide o cabeçalho a partir da rolagem: perto do topo (y < altura) sempre aparece; descer mais
 * que o limiar esconde, subir mais que o limiar mostra; movimento menor mantém como está.
 * `altura` é a do cabeçalho; sem ela, o próprio limiar vale como topo.
 */
export function direcaoCabecalho(
  yAnterior: number,
  y: number,
  limiar: number,
  altura: number = limiar,
): 'mostrar' | 'esconder' | 'manter' {
  if (y < altura) return 'mostrar';
  const d = y - yAnterior;
  if (Math.abs(d) < limiar) return 'manter';
  return d > 0 ? 'esconder' : 'mostrar';
}
