/** Navegação: qual aba da barra do celular está ativa e quando o cabeçalho do computador some. */

export type Aba = 'inicio' | 'explorar' | 'favoritos' | 'buscar';

/**
 * Onde o cabeçalho do computador gruda no topo e some ao descer. Entre 48rem e 64rem (tablet) ele já
 * mostra o menu, mas rola com a página: grudado, roubava altura do Explorar e do mapa crescido.
 * O mesmo valor está em tokens.css, base.css e Cabecalho.astro (conferido em tests/navegacao.test.ts).
 */
export const MEDIA_CABECALHO_GRUDADO = '(min-width: 64rem)';

/** As abas do site, na ordem da barra do celular; `caminho` vai por `url()` de lib/rotas.ts. */
export const ABAS: readonly { id: Aba; rotulo: string; caminho: string }[] = [
  { id: 'inicio', rotulo: 'Início', caminho: '/' },
  { id: 'explorar', rotulo: 'Explorar', caminho: 'explorar/' },
  { id: 'favoritos', rotulo: 'Favoritos', caminho: 'favoritos/' },
  { id: 'buscar', rotulo: 'Buscar', caminho: 'busca/' },
];

/**
 * Aba da barra que corresponde ao caminho. `/onde/`, `/arvore-na-calcada/`, `/troque-por-nativa/` e `/planta/…` pertencem ao Início (vêm do
 * lugar da pessoa); `/especie/…` e `/nome/…` pertencem à Busca (o catálogo só se alcança por ela).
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
    case 'arvore-na-calcada':
    case 'troque-por-nativa':
    case 'planta':
      return 'inicio';
    case 'explorar':
      return 'explorar';
    case 'favoritos':
      return 'favoritos';
    case 'busca':
    case 'especie':
    case 'nome':
      return 'buscar';
    default:
      return null;
  }
}

/**
 * Links do menu do cabeçalho do computador: as abas menos o Início (a marca leva para lá), com
 * `atual` pela mesma regra da barra (ex.: `/especie/…` marca Buscar).
 */
export function linksCabecalho(pathname: string, base: string) {
  const atual = abaAtual(pathname, base);
  return ABAS.filter((a) => a.id !== 'inicio').map((a) => ({ ...a, atual: a.id === atual }));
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
