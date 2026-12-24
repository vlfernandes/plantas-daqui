// Cópias leves da foto principal de cada ficha, servidas pelo próprio site: site/public/fotos/<id>.avif
// (até 1440 px, ~90 KB) e site/public/fotos/mini/<id>.avif (264 px, quadrada, para as listas).
// Só licenças abertas (cc0, cc-by, cc-by-sa); o crédito e o link da origem continuam ao lado da foto.
// Baixa só o que falta e apaga as cópias de fotos que deixaram de ser principais.
// Rode depois de scripts/exportar_site.py. Uso: node scripts/fotos_nossas.mjs
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..', 'site');
const sharp = createRequire(join(site, 'package.json'))('sharp');
const pasta = join(site, 'public', 'fotos');
const mini = join(pasta, 'mini');
mkdirSync(mini, { recursive: true });

const PADRAO = /^https:\/\/inaturalist-open-data\.s3\.amazonaws\.com\/photos\/(\d+)\/medium\.(jpe?g|png)$/i;
const LICENCAS = new Set(['cc0', 'cc-by', 'cc-by-sa']);
const fotos = new Map();
for (const p of JSON.parse(readFileSync(join(site, 'dados', 'curadas.json'), 'utf-8'))) {
  const m = p.foto && PADRAO.exec(p.foto.url);
  if (!m) continue;
  if (!LICENCAS.has(p.foto.licenca)) throw new Error(`${p.slug}: licença ${p.foto.licenca}`);
  fotos.set(m[1], p.foto.url);
}

async function baixar(url) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) {
      if (i === 2) throw e;
    }
  }
}

const fila = [...fotos].filter(([id]) => !existsSync(join(pasta, `${id}.avif`)) || !existsSync(join(mini, `${id}.avif`)));
const falhas = [];
const total = fila.length;
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let item; (item = fila.pop()); ) {
      const [id, url] = item;
      try {
        const original = await baixar(url.replace('/medium.', '/original.')).catch(() => baixar(url.replace('/medium.', '/large.')));
        const base = sharp(original).rotate();
        const [grande, pequena] = await Promise.all([
          base.clone().resize({ width: 1440, height: 1440, fit: 'inside', withoutEnlargement: true }).avif({ quality: 48 }).toBuffer(),
          base.clone().resize({ width: 264, height: 264, fit: 'cover' }).avif({ quality: 50 }).toBuffer(),
        ]);
        writeFileSync(join(pasta, `${id}.avif`), grande);
        writeFileSync(join(mini, `${id}.avif`), pequena);
      } catch (e) {
        falhas.push(`${id}: ${e.message}`);
      }
    }
  }),
);

const arquivos = (d) => readdirSync(d).filter((f) => f.endsWith('.avif'));
for (const d of [pasta, mini]) for (const f of arquivos(d)) if (!fotos.has(f.slice(0, -5))) rmSync(join(d, f));
// a ficha consulta esta lista na montagem do site: sem cópia, usa a foto do iNaturalist
const prontas = [...fotos.keys()].filter((id) => existsSync(join(pasta, `${id}.avif`)) && existsSync(join(mini, `${id}.avif`)));
writeFileSync(join(site, 'dados', 'fotos-nossas.json'), `${JSON.stringify(prontas.map(Number).sort((a, b) => a - b))}\n`);
const mb = (d) => (arquivos(d).reduce((n, f) => n + statSync(join(d, f)).size, 0) / 1e6).toFixed(1);
console.log(`${total - falhas.length} novas, ${prontas.length} de ${fotos.size} prontas; grandes ${mb(pasta)} MB, minis ${mb(mini)} MB`);
if (falhas.length) {
  console.error(falhas.join('\n'));
  process.exit(1);
}
