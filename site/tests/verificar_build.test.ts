import { describe, it, expect, afterAll } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, openSync, ftruncateSync, closeSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const SCRIPT = resolve(__dirname, '../../scripts/verificar_build.mjs');
const raiz = mkdtempSync(join(tmpdir(), 'verificar-'));
afterAll(() => rmSync(raiz, { recursive: true, force: true }));

const PAGINAS = [
  'index.html', 'onde/index.html', 'busca/index.html', 'explorar/index.html',
  'favoritos/index.html', 'sobre/index.html', 'mudas/index.html', 'poda/index.html', 'arvore-na-calcada/index.html', 'troque-por-nativa/index.html', '404.html',
  'planta/rosa/index.html', 'especie/rosa-x/index.html',
];

let n = 0;
function dist(omitir: string[] = []): string {
  const d = join(raiz, `d${n++}`);
  for (const p of PAGINAS) {
    if (omitir.includes(p)) continue;
    mkdirSync(join(d, p, '..'), { recursive: true });
    writeFileSync(join(d, p), '<html></html>');
  }
  return d;
}
const rodar = (d: string, SITE_URL = '') =>
  spawnSync('node', [SCRIPT, d], { encoding: 'utf8', env: { ...process.env, SITE_URL } });

/** Um build pequeno e completo, com base /b/; `trocar` estraga um arquivo. */
function distBusca(trocar: Record<string, (s: string) => string> = {}): string {
  const d = dist();
  const raiz = 'https://x.br/b/';
  const gravar = (p: string, s: string) => writeFileSync(join(d, p), trocar[p]?.(s) ?? s);
  for (const p of PAGINAS.filter((x) => x !== '404.html')) {
    const e = raiz + p.replace(/index\.html$/, '');
    const meta = ['og:title', 'og:description', 'og:site_name', 'og:image:alt', 'twitter:card'].map((m) => `<meta property="${m}" content="x">`);
    gravar(
      p,
      `<html><head><title>${p}</title><meta name="description" content="d ${p}"><link rel="canonical" href="${e}">${meta.join('')}` +
        `<meta property="og:url" content="${e}"><meta property="og:image" content="https://f/1.jpg">` +
        `<script type="application/ld+json">{"@context":"https://schema.org"}</script></head></html>`,
    );
  }
  gravar('sitemap-index.xml', `<loc>${raiz}sitemap-a.xml</loc>`);
  gravar('sitemap-a.xml', `<loc>${raiz}</loc><loc>${raiz}planta/rosa/</loc>`);
  gravar('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${raiz}sitemap-index.xml\n`);
  return d;
}

describe('verificar_build', () => {
  it('pasta válida: sai 0 e imprime contagem e MB', () => {
    const r = rodar(dist());
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/13 arquivos/);
    expect(r.stdout).toMatch(/MB/);
  });
  it('sem index.html: sai 1', () => {
    const r = rodar(dist(['index.html']));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('index.html');
  });
  it.each(PAGINAS.slice(1, 7))('sem %s: sai 1', (p) => {
    expect(rodar(dist([p])).status).toBe(1);
  });
  it('sem nenhuma planta/*: sai 1', () => {
    expect(rodar(dist(['planta/rosa/index.html'])).status).toBe(1);
  });
  it('sem nenhuma especie/*: sai 1', () => {
    expect(rodar(dist(['especie/rosa-x/index.html'])).status).toBe(1);
  });
  it('pasta inexistente: sai 1', () => {
    expect(rodar(join(raiz, 'nao-existe')).status).toBe(1);
  });
  it('601 MB (arquivo esparso): sai 1', () => {
    const d = dist();
    const fd = openSync(join(d, 'grande.bin'), 'w');
    ftruncateSync(fd, 601 * 1024 * 1024);
    closeSync(fd);
    const r = rodar(d);
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/600/);
  });
  it('599 MB (arquivo esparso): sai 0', () => {
    const d = dist();
    const fd = openSync(join(d, 'grande.bin'), 'w');
    ftruncateSync(fd, 599 * 1024 * 1024);
    closeSync(fd);
    expect(rodar(d).status).toBe(0);
  });
});

describe('verificar_build: busca e prévia de link', () => {
  const planta = 'planta/rosa/index.html';
  it('build completo, com base: sai 0', () => {
    const r = rodar(distBusca());
    expect(r.stderr).toBe('');
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('12 páginas conferidas, 2 no sitemap');
  });
  it('com SITE_URL, o sitemap não pode faltar', () => {
    expect(rodar(dist(), 'https://x.br').status).toBe(1);
  });
  it.each<[string, string, (s: string) => string]>([
    ['og:image', planta, (s) => s.replace('https://f/1.jpg', '/1.jpg')],
    ['falta og:site_name', planta, (s) => s.replace('og:site_name', 'x')],
    ['canônica diferente', planta, (s) => s.replace('rel="canonical" href="https://x.br/b/planta', 'rel="canonical" href="https://x.br/planta')],
    ['título repetido', planta, (s) => s.replace(/<title>.*<\/title>/, '<title>index.html</title>')],
    ['descrição repetido', planta, (s) => s.replace(`d ${planta}`, 'd index.html')],
    ['JSON-LD inválido', planta, (s) => s.replace('{"@context"', '{@context"')],
    ['segura', planta, (s) => s.replace(`d ${planta}`, 'Planta segura para pets')],
    ['não é canônica', planta, (s) => s.replace('</head>', '<meta name="robots" content="noindex"></head>')],
    ['ficha fora do sitemap', 'sitemap-a.xml', (s) => s.replace('<loc>https://x.br/b/planta/rosa/</loc>', '')],
    ['repetida no sitemap', 'sitemap-a.xml', (s) => s + s],
    ['robots.txt sem', 'robots.txt', () => 'User-agent: *'],
    ['robots.txt bloqueia', 'robots.txt', (s) => `${s}Disallow: /dados/`],
  ])('acusa: %s', (erro, arquivo, f) => {
    const r = rodar(distBusca({ [arquivo]: f }));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(erro);
  });
});
