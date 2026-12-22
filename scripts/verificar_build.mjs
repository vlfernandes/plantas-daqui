// Verifica o build estático antes da publicação: páginas-chave presentes e
// tamanho total (soma dos tamanhos dos arquivos) dentro do orçamento interno.
// Uso: node scripts/verificar_build.mjs <pasta-dist>
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const LIMITE_MB = 600;
const OBRIGATORIAS = [
  'index.html', 'onde/index.html', 'busca/index.html', 'explorar/index.html',
  'favoritos/index.html', 'sobre/index.html', '404.html',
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
