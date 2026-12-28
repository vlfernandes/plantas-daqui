// Verifica o build estático antes da publicação: páginas-chave presentes e
// tamanho total (soma dos tamanhos dos arquivos) dentro do orçamento interno.
// Com SITE_URL (ou se houver sitemap), confere também busca e prévia de link no HTML gerado.
// Uso: node scripts/verificar_build.mjs <pasta-dist>
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const LIMITE_MB = 600;
const OBRIGATORIAS = [
  'index.html', 'onde/index.html', 'busca/index.html', 'explorar/index.html',
  'favoritos/index.html', 'sobre/index.html', 'mudas/index.html', 'poda/index.html', 'arvore-na-calcada/index.html', 'troque-por-nativa/index.html', '404.html',
];

const dist = resolve(process.argv[2] ?? 'dist');
const erros = [];

function percorrer(pasta) {
  let arquivos = 0;
  let bytes = 0;
  for (const e of readdirSync(pasta, { withFileTypes: true })) {
    const p = join(pasta, e.name);
    if (e.isDirectory()) {
      const r = percorrer(p);
      arquivos += r.arquivos;
      bytes += r.bytes;
    } else if (e.isFile()) {
      arquivos += 1;
      bytes += statSync(p).size;
    }
  }
  return { arquivos, bytes };
}

function temPaginaEm(sub) {
  const base = join(dist, sub);
  if (!existsSync(base)) return false;
  return readdirSync(base, { withFileTypes: true }).some(
    (e) => e.isDirectory() && existsSync(join(base, e.name, 'index.html')),
  );
}

const desescapar = (t) =>
  t.replace(/&(?:#39|apos);/g, "'").replace(/&(?:#34|quot);/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&(?:#38|amp);/g, '&');

function lerCabeca(html) {
  const cabeca = html.slice(0, html.indexOf('</head>'));
  const meta = (nome) => {
    const m = new RegExp(`<meta (?:name|property)="${nome}" content="([^"]*)"`).exec(cabeca);
    return m && desescapar(m[1]);
  };
  return {
    titulo: desescapar(/<title>([^<]*)<\/title>/.exec(cabeca)?.[1] ?? ''),
    canonica: desescapar(/<link rel="canonical" href="([^"]*)"/.exec(cabeca)?.[1] ?? ''),
    noindex: /noindex/.test(meta('robots') ?? ''),
    meta,
    jsonld: [...cabeca.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => m[1]),
  };
}

/** Canônicas, títulos, og:image, JSON-LD, sitemap e robots.txt, como saíram no HTML. */
function verificarBusca() {
  const contagem = new Map(); // um erro repetido em milhares de páginas vira uma linha
  const anotar = (erro, onde) => {
    const c = contagem.get(erro) ?? { n: 0, onde };
    c.n += 1;
    contagem.set(erro, c);
  };
  const paginas = ['', 'explorar', 'busca', 'sobre', 'mudas', 'poda', 'arvore-na-calcada', 'troque-por-nativa', 'onde', 'favoritos'];
  for (const sub of ['planta', 'especie', 'nome']) {
    if (!existsSync(join(dist, sub))) continue;
    for (const e of readdirSync(join(dist, sub), { withFileTypes: true })) if (e.isDirectory()) paginas.push(`${sub}/${e.name}`);
  }
  // a raiz publicada (domínio + BASE_PATH) é a canônica do início
  const raiz = lerCabeca(readFileSync(join(dist, 'index.html'), 'utf-8')).canonica;
  if (!/^https?:\/\/.+\/$/.test(raiz)) {
    erros.push('início sem canônica completa');
    return;
  }
  const canonicas = new Set();
  const vistos = { título: new Set(), descrição: new Set() };
  for (const p of paginas) {
    const html = readFileSync(join(dist, p, 'index.html'), 'utf-8');
    const c = lerCabeca(html);
    const endereco = p ? `${raiz}${p}/` : raiz;
    const descricao = c.meta('description') ?? c.meta('og:description');
    if (!/^https?:\/\//.test(c.meta('og:image') ?? '')) anotar('og:image ausente ou incompleta', p);
    for (const m of ['og:title', 'og:description', 'og:url', 'og:site_name', 'og:image:alt', 'twitter:card']) {
      if (!c.meta(m)) anotar(`falta ${m}`, p);
    }
    if (/\bsegur[ao]s? para (?:pets|cães|gatos|animais)/i.test(`${c.titulo} ${descricao}`)) anotar('diz "segura" para pets', p);
    for (const j of c.jsonld) {
      try {
        if (JSON.parse(j)['@context'] !== 'https://schema.org') anotar('JSON-LD sem @context', p);
      } catch {
        anotar('JSON-LD inválido', p);
      }
    }
    if (p.startsWith('planta/') && !c.noindex && !c.jsonld.length) anotar('ficha sem JSON-LD', p);
    if (c.noindex) continue;
    if (c.canonica !== endereco) anotar('canônica diferente do endereço', p);
    canonicas.add(c.canonica);
    for (const [tipo, texto] of [['título', c.titulo], ['descrição', descricao]]) {
      if (!texto) anotar(`sem ${tipo}`, p);
      else if (vistos[tipo].has(texto)) anotar(`${tipo} repetido em outra página`, p);
      vistos[tipo].add(texto);
    }
  }

  const xml = (nome) => {
    const f = join(dist, nome);
    if (!existsSync(f)) {
      erros.push(`falta ${nome}`);
      return [];
    }
    return [...readFileSync(f, 'utf-8').matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => desescapar(m[1]));
  };
  const noMapa = new Set();
  for (const parte of xml('sitemap-index.xml')) {
    if (!parte.startsWith(raiz)) anotar('parte do sitemap fora do site', parte);
    const urls = xml(parte.slice(raiz.length));
    if (!urls.length || urls.length > 50_000) anotar(`parte do sitemap com ${urls.length} URLs`, parte);
    for (const u of urls) {
      if (noMapa.has(u)) anotar('URL repetida no sitemap', u);
      if (!canonicas.has(u)) anotar('sitemap com URL que não é canônica de página indexável', u);
      noMapa.add(u);
    }
  }
  for (const u of canonicas) if (u.startsWith(`${raiz}planta/`) && !noMapa.has(u)) anotar('ficha fora do sitemap', u);
  const robots = existsSync(join(dist, 'robots.txt')) ? readFileSync(join(dist, 'robots.txt'), 'utf-8') : '';
  if (!robots.includes(`Sitemap: ${raiz}sitemap-index.xml`)) erros.push('robots.txt sem o endereço do sitemap');
  if (/^Disallow:\s*\S/m.test(robots)) erros.push('robots.txt bloqueia páginas');

  for (const [erro, { n, onde }] of contagem) erros.push(`${erro}: ${n} (ex.: ${onde || 'início'})`);
  console.log(`busca: ${paginas.length} páginas conferidas, ${noMapa.size} no sitemap`);
}

if (!existsSync(dist) || !statSync(dist).isDirectory()) {
  console.error(`ERRO: pasta ${dist} não existe`);
  process.exit(1);
}
for (const f of OBRIGATORIAS) {
  if (!existsSync(join(dist, f))) erros.push(`falta ${f}`);
}
for (const sub of ['planta', 'especie']) {
  if (!temPaginaEm(sub)) erros.push(`nenhuma página em ${sub}/*/index.html`);
}
if ((process.env.SITE_URL || existsSync(join(dist, 'sitemap-index.xml'))) && !erros.length) verificarBusca();
const { arquivos, bytes } = percorrer(dist);
const mb = bytes / (1024 * 1024);
if (mb > LIMITE_MB) {
  erros.push(`tamanho ${mb.toFixed(1)} MB acima do limite de ${LIMITE_MB} MB`);
}
console.log(`${arquivos} arquivos, ${mb.toFixed(1)} MB`);
if (erros.length) {
  for (const e of erros) console.error(`ERRO: ${e}`);
  process.exit(1);
}
