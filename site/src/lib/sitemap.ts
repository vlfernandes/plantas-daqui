// Sitemap em partes de até 50 mil URLs (limite do protocolo), com um índice. Sem <lastmod>: o build
// não sabe quando cada página mudou, e o Google só usa a data se ela for exata.
export const MAX_URLS = 50_000;

const CABECA = '<?xml version="1.0" encoding="UTF-8"?>\n';
const NS = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';
const escapar = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const locs = (etiqueta: string, urls: readonly string[]) =>
  urls.map((u) => `<${etiqueta}><loc>${escapar(u)}</loc></${etiqueta}>\n`).join('');

export type Arquivo = { nome: string; xml: string };

/** `grupos`: nome do grupo → URLs completas. `endereco`: nome do arquivo → URL completa dele. */
export function gerarSitemaps(
  grupos: Record<string, readonly string[]>,
  endereco: (arquivo: string) => string,
  max = MAX_URLS,
): Arquivo[] {
  const partes: Arquivo[] = [];
  for (const [grupo, urls] of Object.entries(grupos)) {
    for (let i = 0; i < urls.length; i += max) {
      const nome = `sitemap-${grupo}${urls.length > max ? `-${i / max + 1}` : ''}`;
      partes.push({ nome, xml: `${CABECA}<urlset ${NS}>\n${locs('url', urls.slice(i, i + max))}</urlset>\n` });
    }
  }
  const indice = locs('sitemap', partes.map((p) => endereco(`${p.nome}.xml`)));
  return [{ nome: 'sitemap-index', xml: `${CABECA}<sitemapindex ${NS}>\n${indice}</sitemapindex>\n` }, ...partes];
}
