// sitemap-index.xml e as partes. O sitemap exige URLs completas: sem SITE_URL não sai nenhum arquivo.
// Fora dele: /onde/ e /favoritos/ (dependem do lugar e do aparelho da pessoa), a 404 e as espécies
// do catálogo que noSitemap (lib/seo.ts) deixa de lado.
import curadas from '../../dados/curadas.json';
import nomes from '../../dados/nomes.json';
import { lerCatalogo } from '../lib/catalogo';
import { absoluta, noSitemap } from '../lib/seo';
import { gerarSitemaps } from '../lib/sitemap';

export function getStaticPaths() {
  if (!import.meta.env.SITE) return [];
  const completa = (caminho: string) => absoluta(caminho)!;
  const especies: string[] = [];
  for (const e of lerCatalogo()) if (noSitemap(e)) especies.push(completa(`especie/${e.slug}/`));
  const arquivos = gerarSitemaps(
    {
      paginas: ['', 'explorar/', 'busca/', 'arvore-na-calcada/', 'troque-por-nativa/', 'mudas/', 'poda/', 'sobre/'].map(completa),
      fichas: curadas.map((p) => completa(`planta/${p.slug}/`)).sort(),
      nomes: nomes.map((n) => completa(`nome/${n.slug}/`)),
      especies: especies.sort(),
    },
    completa,
  );
  return arquivos.map(({ nome, xml }) => ({ params: { sitemap: nome }, props: { xml } }));
}

export function GET({ props }: { props: { xml: string } }) {
  return new Response(props.xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
