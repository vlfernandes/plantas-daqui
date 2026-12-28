// JSON-LD (schema.org). Só o que está visível na página: nada de datas, autores ou notas que a
// pessoa não vê. Todas as URLs são completas; sem SITE_URL as páginas saem sem JSON-LD.
import { maiuscula, tituloFicha } from './ficha';
import { nomeFotografo, soCientifico } from './rotulos';
import { NOME_SITE } from './seo';
import type { Fonte, Foto, PlantaCompleta } from './tipos';

export type JsonLd = Record<string, unknown>;

// O iNaturalist publica as fotos nas versões 4.0 (CC BY, CC BY-SA) e 1.0 (CC0).
const LICENCAS: Record<Foto['licenca'], string> = {
  cc0: 'https://creativecommons.org/publicdomain/zero/1.0/',
  'cc-by': 'https://creativecommons.org/licenses/by/4.0/',
  'cc-by-sa': 'https://creativecommons.org/licenses/by-sa/4.0/',
};

/** contentUrl é a mesma URL do <img> da página; acquireLicensePage, a do link do crédito. */
export function dadosImagem(foto: Foto): JsonLd {
  const credito = nomeFotografo(foto);
  return {
    '@type': 'ImageObject',
    contentUrl: foto.url,
    license: LICENCAS[foto.licenca],
    acquireLicensePage: foto.origem,
    ...(credito ? { creditText: credito } : {}),
  };
}

export const dadosSite = (inicio: string): JsonLd => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: NOME_SITE,
  alternateName: ['PlantasDaqui', 'plantasdaqui.com.br'], // se o Google não usar o nome, usa um destes
  url: inicio,
  inLanguage: 'pt-BR',
});

type Ficha = {
  planta: Pick<PlantaCompleta, 'popular' | 'cientifico' | 'nomes' | 'resumo'>;
  /** As fotos mostradas, a principal primeiro. */
  fotos: readonly Foto[];
  /** As fontes das notas, na ordem da página. */
  fontes: readonly Fonte[];
  urls: { pagina: string; inicio: string; explorar: string };
};

/** WebPage (não Article: a ficha não mostra autor nem data) sobre um Taxon, com trilha, fotos e fontes. */
export function dadosFicha({ planta: p, fotos, fontes, urls }: Ficha): JsonLd {
  const nome = maiuscula(p.popular);
  const outros = p.nomes.filter((n) => n.toLocaleLowerCase('pt-BR') !== p.popular.toLocaleLowerCase('pt-BR'));
  const nomesPopulares = [p.popular, ...outros].filter((n) => !soCientifico(n, p.cientifico));
  const imagens = fotos.map(dadosImagem);
  const degrau = (position: number, name: string, item: string) => ({ '@type': 'ListItem', position, name, item });
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    url: urls.pagina,
    name: tituloFicha(p),
    ...(p.resumo ? { description: p.resumo } : {}),
    inLanguage: 'pt-BR',
    isPartOf: { '@type': 'WebSite', name: NOME_SITE, url: urls.inicio },
    about: { '@type': 'Taxon', name: p.cientifico, ...(nomesPopulares.length ? { alternateName: nomesPopulares } : {}) },
    ...(imagens.length ? { primaryImageOfPage: imagens[0] } : {}),
    ...(imagens.length > 1 ? { image: imagens.slice(1) } : {}),
    citation: fontes.map((f) => ({
      '@type': 'CreativeWork',
      name: f.titulo,
      url: f.url,
      ...(f.autor ? { creditText: f.autor } : {}),
      ...(f.ano ? { datePublished: String(f.ano) } : {}),
    })),
    breadcrumb: {
      '@type': 'BreadcrumbList',
      itemListElement: [
        degrau(1, NOME_SITE, urls.inicio),
        degrau(2, 'Explorar', urls.explorar),
        degrau(3, nome, urls.pagina),
      ],
    },
  };
}

/** JSON para dentro de <script>: "<" escapado, para nenhum texto fechar a etiqueta. */
export const serializar = (dados: JsonLd): string => JSON.stringify(dados).replace(/</g, '\\u003c');
