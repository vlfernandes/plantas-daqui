// Desenha a imagem padrão das prévias de link (site/public/previa.png, 1200 × 630) com a
// identidade do site: papel, curvas de nível, mapa dos biomas e os títulos condensados.
// Só precisa rodar de novo se a identidade mudar. Usa o Chrome instalado (variável CHROME para outro caminho).
// Uso: node scripts/gerar_imagem_previa.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gerarCurvas } from '../site/src/lib/curvas.ts';

const site = join(dirname(fileURLToPath(import.meta.url)), '..', 'site');
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const mapa = JSON.parse(readFileSync(join(site, 'dados', 'mapa.json'), 'utf-8'));
const fonte = (pacote, arquivo) =>
  `data:font/woff2;base64,${readFileSync(join(site, 'node_modules/@fontsource-variable', pacote, 'files', arquivo)).toString('base64')}`;
// as cores vivas dos biomas (DESIGN.md)
const CORES = {
  Amazônia: '#00952b', Caatinga: '#d84b00', Cerrado: '#b96c00',
  'Mata Atlântica': '#009389', Pampa: '#7d8b00', Pantanal: '#0084df',
};
const curvas = gerarCurvas({ largura: 1200, altura: 630 });

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: T; src: url(${fonte('sofia-sans-condensed', 'sofia-sans-condensed-latin-wght-normal.woff2')}); font-weight: 1 1000; }
@font-face { font-family: C; src: url(${fonte('atkinson-hyperlegible-next', 'atkinson-hyperlegible-next-latin-wght-normal.woff2')}); font-weight: 200 800; }
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; overflow: hidden; position: relative; background: #e2ebf0; color: #14191f; }
.curvas { position: absolute; inset: 0; fill: none; stroke: #c3d1db; stroke-width: 1; }
.curvas .m { stroke-width: 1.8; }
.faixa { position: absolute; inset: 0 0 auto; height: 18px; display: flex; }
.faixa i { flex: 1; }
.mapa { position: absolute; right: 44px; top: 50px; width: 548px; height: 548px; }
.texto { position: absolute; left: 64px; top: 78px; bottom: 60px; width: 570px; display: flex; flex-direction: column; }
.marca { display: flex; align-items: center; gap: 14px; font: 820 46px/1 T; text-transform: uppercase; letter-spacing: .01em; }
.marca svg { height: 50px; }
h1 { margin-top: auto; white-space: nowrap; font: 820 104px/.92 T; text-transform: uppercase; letter-spacing: -.012em; }
p { margin-top: 30px; font: 400 31px/1.35 C; }
</style>
<svg class="curvas" viewBox="0 0 1200 630"><path d="${curvas.finas}"/><path class="m" d="${curvas.mestras}"/></svg>
<div class="faixa">${Object.values(CORES).map((c) => `<i style="background:${c}"></i>`).join('')}</div>
<svg class="mapa" viewBox="${mapa.viewBox}">${Object.entries(CORES)
  .map(([b, c]) => `<path d="${mapa.biomas[b]}" fill="${c}" stroke="#f1f5f7" stroke-width="1.5"/>`)
  .join('')}<path d="${mapa.contorno}" fill="none" stroke="#14191f" stroke-width="2.5"/></svg>
<div class="texto">
<div class="marca"><svg viewBox="0 0 24 32"><path fill="#24384a" d="M12 1.5C6.2 1.5 1.5 6.1 1.5 11.9c0 7.6 8.6 16.3 9.8 18.3.3.5 1.1.5 1.4 0 1.2-2 9.8-10.7 9.8-18.3C22.5 6.1 17.8 1.5 12 1.5Z"/><circle cx="12" cy="11.6" r="3.6" fill="#f1f5f7"/></svg>Plantas Daqui</div>
<h1>Plante o que<br>é daqui.</h1>
<p>Plantas nativas do Brasil, pelo bioma de onde você mora.</p>
</div>`;

const tmp = mkdtempSync(join(tmpdir(), 'previa-'));
try {
  writeFileSync(join(tmp, 'previa.html'), html);
  mkdirSync(join(site, 'public'), { recursive: true });
  execFileSync(chrome, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    '--window-size=1200,630', '--virtual-time-budget=2000', `--user-data-dir=${join(tmp, 'perfil')}`,
    `--screenshot=${join(site, 'public', 'previa.png')}`, join(tmp, 'previa.html'),
  ], { stdio: 'ignore', timeout: 60000 });
} finally {
  rmSync(tmp, { recursive: true, force: true, maxRetries: 5 });
}
