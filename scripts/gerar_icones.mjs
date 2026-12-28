// Gera os ícones do site a partir de site/src/lib/marca.mjs: favicon.svg, favicon.ico (48 px),
// icone-192.png (o Google pede mais de 48 px) e apple-touch-icon.png (180 px, fundo de papel). Só precisa rodar se o símbolo mudar.
// Uso: node scripts/gerar_icones.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { svgMarca } from '../site/src/lib/marca.mjs';

const publico = join(dirname(fileURLToPath(import.meta.url)), '..', 'site', 'public');
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const tmp = mkdtempSync(join(tmpdir(), 'icones-'));

function png(svg, lado, fundo) {
  const html = join(tmp, `${lado}.html`);
  const saida = join(tmp, `${lado}.png`);
  writeFileSync(html, `<!doctype html><style>*{margin:0}svg{display:block;width:${lado}px;height:${lado}px}</style>${svg}`);
  execFileSync(chrome, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    `--window-size=${lado},${lado}`, `--default-background-color=${fundo}`,
    `--user-data-dir=${join(tmp, 'perfil')}`, `--screenshot=${saida}`, html,
  ], { stdio: 'ignore', timeout: 60000 });
  return readFileSync(saida);
}

try {
  const quadrado = svgMarca({ viewBox: '0 0 48 48' });
  writeFileSync(join(publico, 'favicon.svg'), `${quadrado}\n`);
  const p48 = png(quadrado, 48, '00000000');
  const cabeca = Buffer.alloc(22);
  cabeca.writeUInt16LE(1, 2); // ícone
  cabeca.writeUInt16LE(1, 4); // uma imagem
  cabeca.writeUInt8(48, 6);
  cabeca.writeUInt8(48, 7);
  cabeca.writeUInt16LE(1, 10);
  cabeca.writeUInt16LE(32, 12);
  cabeca.writeUInt32LE(p48.length, 14);
  cabeca.writeUInt32LE(22, 18);
  writeFileSync(join(publico, 'favicon.ico'), Buffer.concat([cabeca, p48]));
  writeFileSync(join(publico, 'icone-192.png'), png(quadrado, 192, '00000000'));
  const papel = '<rect x="-9" y="-9" width="66" height="66" fill="#e2ebf0"/>';
  writeFileSync(join(publico, 'apple-touch-icon.png'), png(svgMarca({ viewBox: '-9 -9 66 66', fundo: papel }), 180, 'e2ebf0ff'));
} finally {
  rmSync(tmp, { recursive: true, force: true, maxRetries: 5 });
}
