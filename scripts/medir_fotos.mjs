// Mede a foto que cada página mostra na prévia de link (og:image) e escolhe o tamanho dela.
// O WhatsApp pede imagem com menos de 600 KB e pelo menos 300 px de largura
// (developers.facebook.com, "Link previews"); há relatos de prévia que some acima de 300 KB.
// Por isso: "large" (1024 px) se couber em 300 KB; senão "medium" (500 px). Foto em pé cujo
// "medium" tem menos de 300 px de largura: "large" até 600 KB.
// Se nem assim a principal chega a 300 px, mede as outras fotos da ficha até achar uma que chegue.
// Só baixa o começo de cada arquivo. Foto já medida não é pedida de novo.
// Uso: node scripts/medir_fotos.mjs   → site/dados/fotos-previa.json { "<id>": ["large", largura, altura] }
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const FOLGA = 300 * 1000;
const MAXIMO = 600 * 1000;
const LARGURA_MIN = 300;
const dados = join(dirname(fileURLToPath(import.meta.url)), '..', 'site', 'dados');
const saida = join(dados, 'fotos-previa.json');
const ler = (f) => JSON.parse(readFileSync(f, 'utf-8'));
const PADRAO = /\/photos\/(\d+)\/medium\.(jpe?g|png)$/i;

/** Largura e altura no cabeçalho de um PNG ou JPEG; null se o trecho não chega lá. */
export function dimensoes(b) {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b.length < 4 || b.readUInt16BE(0) !== 0xffd8) return null;
  let i = 2;
  let girada = false;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1];
    if (m === 0xff) { i += 1; continue; }
    const n = b.readUInt16BE(i + 2);
    if (m === 0xe1 && b.toString('latin1', i + 4, i + 8) === 'Exif') girada = orientacao(b.subarray(i + 10, i + 2 + n)) >= 5;
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) {
      const [a, l] = [b.readUInt16BE(i + 5), b.readUInt16BE(i + 7)];
      return girada ? [a, l] : [l, a];
    }
    i += 2 + n;
  }
  return null;
}

/** Orientação do EXIF (5 a 8 = foto deitada de lado, largura e altura trocadas). */
function orientacao(t) {
  if (t.length < 14) return 1;
  const le = t.toString('latin1', 0, 2) === 'II';
  const u16 = (p) => (p + 2 <= t.length ? (le ? t.readUInt16LE(p) : t.readUInt16BE(p)) : 0);
  const ifd = le ? t.readUInt32LE(4) : t.readUInt32BE(4);
  for (let k = 0; k < u16(ifd); k++) {
    const p = ifd + 2 + k * 12;
    if (u16(p) === 0x0112) return u16(p + 8);
  }
  return 1;
}

async function medir(url) {
  for (const fim of [65535, 1048575]) {
    const r = await fetch(url, { headers: { Range: `bytes=0-${fim}` } });
    if (!r.ok) throw new Error(`HTTP ${r.status} em ${url}`);
    const corpo = Buffer.from(await r.arrayBuffer());
    const bytes = Number(r.headers.get('content-range')?.split('/')[1] ?? corpo.length);
    const d = dimensoes(corpo);
    if (d) return { bytes, d };
  }
  throw new Error(`sem dimensões em ${url}`);
}

async function principal() {
  const urls = new Set();
  for (const f of readdirSync(join(dados, 'plantas'))) {
    const p = ler(join(dados, 'plantas', f));
    const foto = p.fotos[0] ?? p.foto;
    if (foto) urls.add(foto.url);
  }
  for (const f of readdirSync(join(dados, 'catalogo'))) {
    if (!/^\d+\.json$/.test(f)) continue;
    for (const e of ler(join(dados, 'catalogo', f))) if (e.foto) urls.add(e.foto.url);
  }
  const principais = readdirSync(join(dados, 'plantas')).map((f) => ler(join(dados, 'plantas', f)).fotos);
  const antes = existsSync(saida) ? ler(saida) : {};
  const depois = {};
  const fila = [...urls].filter((u) => PADRAO.test(u));
  let falhas = 0;
  async function escolher(u) {
    const id = PADRAO.exec(u)[1];
    if (depois[id]) return;
    if (antes[id]) { depois[id] = antes[id]; return; }
    try {
      const grande = await medir(u.replace('/medium.', '/large.'));
      if (grande.bytes <= FOLGA) { depois[id] = ['large', ...grande.d]; return; }
      const media = await medir(u);
      depois[id] = media.d[0] < LARGURA_MIN && grande.bytes < MAXIMO ? ['large', ...grande.d] : ['medium', ...media.d];
    } catch (e) {
      falhas += 1;
      console.error(String(e));
    }
  }
  async function trabalhar() {
    for (let u = fila.pop(); u; u = fila.pop()) await escolher(u);
  }
  await Promise.all(Array.from({ length: 12 }, trabalhar));
  // Principal ainda estreita: mede as outras da ficha até achar uma que sirva (lib/seo.ts::fotoDaPrevia).
  const estreita = (f) => (depois[PADRAO.exec(f.url)?.[1]]?.[1] ?? 0) < LARGURA_MIN;
  for (const [principal, ...outras] of principais) {
    if (!principal || !PADRAO.test(principal.url) || !estreita(principal)) continue;
    for (const f of outras.filter((x) => PADRAO.test(x.url))) {
      await escolher(f.url);
      if (!estreita(f)) break;
    }
  }
  const linhas = Object.keys(depois).sort((a, b) => a - b).map((id) => `"${id}":${JSON.stringify(depois[id])}`);
  writeFileSync(saida, `{\n${linhas.join(',\n')}\n}\n`);
  console.log(`${linhas.length} fotos medidas, ${falhas} falhas`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await principal();
