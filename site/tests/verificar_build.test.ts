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
  'favoritos/index.html', 'sobre/index.html', '404.html',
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
const rodar = (d: string) => spawnSync('node', [SCRIPT, d], { encoding: 'utf8' });

describe('verificar_build', () => {
  it('pasta válida: sai 0 e imprime contagem e MB', () => {
    const r = rodar(dist());
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/9 arquivos/);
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
