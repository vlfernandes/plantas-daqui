import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lerCatalogo } from '../src/lib/catalogo';
import { dadosFicha, dadosImagem, dadosSite, serializar } from '../src/lib/dadosEstruturados';
import { absoluta, descricaoEspecie, descricaoFicha, fotoDaPrevia, imagemDaFoto, listaE, noSitemap, tituloEspecie } from '../src/lib/seo';
import { gerarSitemaps } from '../src/lib/sitemap';
import type { EspecieCatalogo, Foto, PlantaCompleta } from '../src/lib/tipos';

const PASTA = join(__dirname, '../dados/plantas');
const plantas = readdirSync(PASTA).map((f) => JSON.parse(readFileSync(join(PASTA, f), 'utf-8')) as PlantaCompleta);
const acai = plantas.find((p) => p.slug === 'acaizeiro')!;
const foto: Foto = {
  url: 'https://inaturalist-open-data.s3.amazonaws.com/photos/1/medium.jpeg',
  autor: '(c) Ana Silva, some rights reserved (CC BY)',
  licenca: 'cc-by',
  origem: 'https://www.inaturalist.org/photos/1',
};
const especie: EspecieCatalogo = {
  id: 1, slug: 'x-y', cientifico: 'Xus yus', familia: 'Xaceae', populares: [], biomas: ['Cerrado', 'Amazônia'],
  estados: ['PA', 'AM'], endemica: true, ameacada: 'EN', url_flora: '', curada: null, foto: null,
};

describe('endereços', () => {
  it('completa com a base; sem SITE_URL, undefined', () => {
    expect(absoluta('planta/x/', 'https://a.br', '/b/')).toBe('https://a.br/b/planta/x/');
    expect(absoluta('', 'https://a.br', '/')).toBe('https://a.br/');
    expect(absoluta('planta/x/', undefined)).toBeUndefined();
  });
});

describe('descrição da ficha', () => {
  it('nome popular, científico, bioma e o que ela oferece', () => {
    expect(descricaoFicha(acai)).toBe(
      'Açaizeiro (Euterpe oleracea), palmeira nativa da Amazônia e do Cerrado. Até 20 m, sol pleno. Dá fruto comestível e atrai abelhas, aves e borboletas.',
    );
  });
  it('tóxica vem antes do resto', () => {
    const p = { ...acai, pets_sem_relatos: false, campos: { ...acai.campos, pets: { valor: 'toxica', confianca: 'confirmado' as const, citacoes: [] } } };
    expect(descricaoFicha(p)).toContain('do Cerrado. Tóxica para pets. Até 20 m');
  });
  it('todas: únicas, de tamanho razoável e nunca "segura"', () => {
    const textos = plantas.map(descricaoFicha);
    expect(new Set(textos).size).toBe(plantas.length);
    for (const t of textos) {
      expect(t.length).toBeLessThanOrEqual(190);
      // "porto-seguro" é o nome popular de uma bromélia
      expect(t.replace(/porto-seguro/i, '')).not.toMatch(/segur[ao]|undefined|null/i);
    }
  });
});

describe('catálogo', () => {
  it('sem nome popular: científico e família', () => {
    expect(tituloEspecie(especie)).toBe('Xus yus (Xaceae)');
    expect(descricaoEspecie(especie)).toBe(
      'Xus yus, planta nativa da Amazônia e do Cerrado, da família Xaceae. Ocorre em AM e PA. Ameaçada de extinção: em perigo. Só existe no Brasil.',
    );
  });
  it('com nome popular, ele vai na frente', () => {
    const e = { ...especie, populares: ['ipê', 'pau'], biomas: [], estados: [], endemica: false, ameacada: null };
    expect(tituloEspecie(e)).toBe('Ipê (Xus yus)');
    expect(descricaoEspecie(e)).toBe('Ipê (Xus yus), planta nativa do Brasil, da família Xaceae. Também chamada de pau.');
  });
  it('no sitemap: sem ficha, com foto ou com nome popular e lugar', () => {
    expect(noSitemap({ ...especie, populares: ['ipê'] })).toBe(true);
    expect(noSitemap(especie)).toBe(false);
    expect(noSitemap({ ...especie, foto })).toBe(true);
    expect(noSitemap({ ...especie, populares: ['ipê'], curada: 'ipe' })).toBe(false);
    expect(noSitemap({ ...especie, populares: ['ipê'], biomas: [], estados: [] })).toBe(false);
  });
  it('toda espécie com foto entra no sitemap', () => {
    for (const e of lerCatalogo(join(__dirname, '../dados/catalogo'))) if (e.foto && !e.curada) expect(noSitemap(e), e.slug).toBe(true);
  });
  it('lista', () => {
    expect([listaE([]), listaE(['a']), listaE(['a', 'b', 'c'])]).toEqual(['', 'a', 'a, b e c']);
  });
});

describe('imagem da prévia', () => {
  it('usa o tamanho e as dimensões medidas, com crédito no alt', () => {
    expect(imagemDaFoto(foto, 'Ipê', { 1: ['large', 1024, 768] })).toEqual({
      url: foto.url.replace('medium', 'large'), alt: 'Ipê. Foto: Ana Silva · CC BY', largura: 1024, altura: 768,
    });
  });
  it('foto não medida: medium, sem dimensões', () => {
    expect(imagemDaFoto(foto, 'Ipê', {})).toEqual({ url: foto.url, alt: 'Ipê. Foto: Ana Silva · CC BY' });
  });
});

describe('foto da prévia', () => {
  const n = (i: number) => ({ ...foto, url: foto.url.replace(/photos\/\d+/, `photos/${i}`) });
  const fotos = [n(1), n(2), n(3)];
  it('a principal, se tem largura ou ainda não foi medida', () => {
    expect(fotoDaPrevia(fotos, { 1: ['medium', 300, 500] })).toBe(fotos[0]);
    expect(fotoDaPrevia(fotos, {})).toBe(fotos[0]);
    expect(fotoDaPrevia([], {})).toBeUndefined();
  });
  it('principal estreita: a primeira das outras com 300 px; sem nenhuma, ela mesma', () => {
    expect(fotoDaPrevia(fotos, { 1: ['medium', 281, 500], 2: ['medium', 290, 500], 3: ['large', 768, 1024] })).toBe(fotos[2]);
    expect(fotoDaPrevia(fotos, { 1: ['medium', 281, 500] })).toBe(fotos[0]);
  });
  it('nenhuma ficha fica com prévia estreita', () => {
    const semOutra = ['bacaba-mirim']; // uma foto livre só, com 281 px, e a versão grande passa de 600 KB
    const pasta = join(__dirname, '../dados/plantas');
    for (const f of readdirSync(pasta)) {
      const p = JSON.parse(readFileSync(join(pasta, f), 'utf-8'));
      const previa = fotoDaPrevia(p.fotos);
      if (previa && !semOutra.includes(p.slug)) expect(imagemDaFoto(previa, p.popular).largura ?? 300, p.slug).toBeGreaterThanOrEqual(300);
    }
  });
});

describe('JSON-LD', () => {
  const urls = { pagina: 'https://a.br/planta/x/', inicio: 'https://a.br/', explorar: 'https://a.br/explorar/' };
  it('ficha só com nome científico não repete o nome', () => {
    const p = { ...plantas[0], popular: 'Monstera dubia', cientifico: 'Monstera dubia', nomes: ['Monstera dubia'] };
    expect(descricaoFicha(p)).toMatch(/^Monstera dubia, /);
    const urls = { pagina: 'https://x/p/', inicio: 'https://x/', explorar: 'https://x/e/' };
    expect(dadosFicha({ planta: p, fotos: [], fontes: [], urls }).about).toEqual({ '@type': 'Taxon', name: 'Monstera dubia' });
  });

  it('imagem: licença, crédito e a página da foto', () => {
    expect(dadosImagem(foto)).toEqual({
      '@type': 'ImageObject', contentUrl: foto.url, license: 'https://creativecommons.org/licenses/by/4.0/',
      acquireLicensePage: foto.origem, creditText: 'Ana Silva',
    });
    expect(dadosImagem({ ...foto, autor: 'no rights reserved', licenca: 'cc0' })).not.toHaveProperty('creditText');
  });
  it('ficha: táxon, fontes e trilha em ordem', () => {
    const d = dadosFicha({
      planta: acai, fotos: [foto], urls,
      fontes: [{ id: 'a', titulo: 'T', autor: 'A', ano: null, url: 'https://f/', licenca: '', lida: null }],
    }) as any;
    expect(d.about).toMatchObject({ '@type': 'Taxon', name: 'Euterpe oleracea' });
    expect(d.about.alternateName.filter((n: string) => n === 'açaizeiro')).toHaveLength(1);
    expect(d.citation).toEqual([{ '@type': 'CreativeWork', name: 'T', url: 'https://f/', creditText: 'A' }]);
    expect(d.breadcrumb.itemListElement.map((i: any) => [i.position, i.name, i.item])).toEqual([
      [1, 'Plantas Daqui', urls.inicio], [2, 'Explorar', urls.explorar], [3, 'Açaizeiro', urls.pagina],
    ]);
    expect(d).not.toHaveProperty('image');
  });
  it('texto não fecha a etiqueta <script>', () => {
    const s = serializar({ ...dadosSite('https://a.br/'), name: '</script><b>' });
    expect(s).not.toContain('<');
    expect(JSON.parse(s).name).toBe('</script><b>');
  });
});

describe('sitemap', () => {
  const completa = (a: string) => `https://a.br/${a}`;
  it('parte no limite, índice com todas as partes e & escapado', () => {
    const r = gerarSitemaps({ um: ['https://a.br/?a&b'], muitos: ['1', '2', '3'].map(completa) }, completa, 2);
    expect(r.map((x) => x.nome)).toEqual(['sitemap-index', 'sitemap-um', 'sitemap-muitos-1', 'sitemap-muitos-2']);
    expect(r[0].xml.match(/<sitemap><loc>/g)).toHaveLength(3);
    expect(r[1].xml).toContain('<loc>https://a.br/?a&amp;b</loc>');
    expect(r[3].xml).toContain('<loc>https://a.br/3</loc>');
  });
});
