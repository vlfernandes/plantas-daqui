// Imagem para mandar no WhatsApp: desenhada no aparelho (nada é enviado a lugar nenhum), mostrada antes
// num <dialog> (components/ImagemMandar.astro) e então mandada pela folha do celular ou baixada.
import { fotoNossa } from '../lib/fotoNossa';
import { quebrar, recorte, type CartaoPlanta, type ItemCidade } from '../lib/imagem';
import { FOLHA, NERVURAS, PARTES } from '../lib/marca.mjs';
import type { Foto } from '../lib/tipos';
import { q } from './lugar';

const L = 1080;
const A = 1350;
const M = 56;
const TINTA = '#14191f';
const SUAVE = '#4a5866';
const PAPEL = '#f1f5f7';
const TITULO = '"Sofia Sans Condensed Variable", "Arial Narrow", sans-serif';
const TEXTO = '"Atkinson Hyperlegible Next Variable", system-ui, sans-serif';
const SITE = 'plantasdaqui.com.br';

type Ctx = CanvasRenderingContext2D;

async function tela(): Promise<[HTMLCanvasElement, Ctx]> {
  // sem as letras do site carregadas, o canvas usaria a do sistema sem avisar
  await Promise.all([`820 90px ${TITULO}`, `400 40px ${TEXTO}`, `700 40px ${TEXTO}`, `italic 400 40px ${TEXTO}`].map((f) => document.fonts.load(f, 'Ãç')));
  const c = document.createElement('canvas');
  c.width = L;
  c.height = A;
  const x = c.getContext('2d');
  if (!x) throw new Error('sem canvas');
  x.fillStyle = PAPEL;
  x.fillRect(0, 0, L, A);
  x.textBaseline = 'alphabetic';
  return [c, x];
}

function carregar(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, erro) => {
    const i = new Image();
    i.crossOrigin = 'anonymous'; // sem isto, a foto de fora travaria a gravação do canvas
    i.onload = () => ok(i);
    i.onerror = erro;
    i.src = src;
  });
}
async function carregarFoto(foto: Foto): Promise<HTMLImageElement | null> {
  const nossa = fotoNossa(foto.url);
  for (const src of [nossa, foto.url]) {
    if (!src) continue;
    try {
      return await carregar(src);
    } catch {
      /* tenta a próxima */
    }
  }
  return null;
}

function porFoto(x: Ctx, img: HTMLImageElement | null, px: number, py: number, w: number, h: number) {
  x.fillStyle = '#d0dbe3';
  x.fillRect(px, py, w, h);
  if (img) x.drawImage(img, ...recorte(img.naturalWidth, img.naturalHeight, w, h), px, py, w, h);
}

/** Escreve a partir da linha de base `y` e devolve a linha de base seguinte. */
function escrever(x: Ctx, linhas: string[], px: number, y: number, altura: number): number {
  for (const l of linhas) {
    x.fillText(l, px, y);
    y += altura;
  }
  return y;
}

/** Título na maior letra que cabe em `maxLinhas`. */
function titulo(x: Ctx, texto: string, largura: number, maxLinhas: number, maior: number, menor: number) {
  for (let t = maior; ; t -= 4) {
    x.font = `820 ${t}px ${TITULO}`;
    const linhas = quebrar(texto, largura, (s) => x.measureText(s).width);
    const cabe = linhas.length <= maxLinhas && linhas.every((l) => x.measureText(l).width <= largura);
    if (cabe || t <= menor) return { linhas, tamanho: t };
  }
}

/** Uma linha só, encurtada com reticências se não couber. */
function umaLinha(x: Ctx, texto: string, largura: number): string {
  if (x.measureText(texto).width <= largura) return texto;
  let t = texto;
  while (t.length > 1 && x.measureText(`${t}…`).width > largura) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

function faixa(x: Ctx, y: number) {
  PARTES.forEach((p, i) => {
    x.fillStyle = p.cor;
    x.fillRect((i * L) / PARTES.length, y, L / PARTES.length + 1, 12);
  });
}

function rodape(x: Ctx, chamada: string) {
  const alto = 78;
  const y = A - 44 - alto;
  const e = alto / 46;
  x.save();
  x.translate(M - 7 * e, y - e);
  x.scale(e, e);
  const folha = new Path2D(FOLHA);
  x.save();
  x.clip(folha);
  for (const p of PARTES) {
    x.fillStyle = p.cor;
    x.fill(new Path2D(p.d));
  }
  x.strokeStyle = PAPEL;
  x.lineWidth = 2.4;
  x.stroke(new Path2D(NERVURAS));
  x.restore();
  x.strokeStyle = TINTA;
  x.lineWidth = 2;
  x.stroke(folha);
  x.restore();
  const px = M + 34 * e + 24;
  x.fillStyle = SUAVE;
  x.font = `400 30px ${TEXTO}`;
  x.fillText(chamada, px, y + 26);
  x.fillStyle = TINTA;
  x.font = `820 50px ${TITULO}`;
  x.fillText(SITE, px, y + 72);
}

const jpeg = (c: HTMLCanvasElement) =>
  new Promise<Blob>((ok, erro) => c.toBlob((b) => (b ? ok(b) : erro(new Error('canvas vazio'))), 'image/jpeg', 0.9));

export async function imagemPlanta(p: CartaoPlanta): Promise<Blob> {
  const [[c, x], foto] = await Promise.all([tela(), p.foto ? carregarFoto(p.foto) : null]);
  const largura = L - 2 * M;
  const medir = (s: string) => x.measureText(s).width;
  const nome = titulo(x, p.nome.toLocaleUpperCase('pt-BR'), largura, 2, 116, 60);
  x.font = `400 38px ${TEXTO}`;
  const dados = quebrar(p.dados, largura, medir);
  const onde = quebrar(p.onde, largura, medir);
  const alturaNome = nome.tamanho * 0.94;
  const texto =
    56 + 24 + nome.linhas.length * alturaNome + (p.cientifico ? 58 : 14) + (dados.length + onde.length) * 50 + (p.cuidado ? 66 : 0) + 170;
  const alto = Math.round(A - texto); // a foto fica com o que o texto não usa
  porFoto(x, foto, 0, 0, L, alto);
  faixa(x, alto);

  x.fillStyle = SUAVE;
  x.font = `400 24px ${TEXTO}`;
  if (foto) x.fillText(umaLinha(x, p.credito, largura), M, alto + 46);
  let y = alto + 56 + 24 + nome.tamanho * 0.72;
  x.fillStyle = TINTA;
  x.font = `820 ${nome.tamanho}px ${TITULO}`;
  y = escrever(x, nome.linhas, M, y, alturaNome) - alturaNome;
  y += 60;
  if (p.cientifico) {
    x.fillStyle = SUAVE;
    x.font = `italic 400 40px ${TEXTO}`;
    x.fillText(umaLinha(x, p.cientifico, largura), M, y - 4);
    y += 54;
  }
  x.fillStyle = TINTA;
  x.font = `400 38px ${TEXTO}`;
  y = escrever(x, [...dados, ...onde], M, y, 50);
  if (p.cuidado) {
    x.font = `700 36px ${TEXTO}`;
    x.fillStyle = TINTA;
    x.fillRect(M, y - 32, medir(p.cuidado) + 36, 54);
    x.fillStyle = '#ffffff';
    x.fillText(p.cuidado, M + 18, y + 7);
  }
  rodape(x, 'Como cuidar e de onde vêm os dados:');
  return jpeg(c);
}

export type CartaoCidade = { cidade: string; bioma: string; itens: ItemCidade[]; total: number };

export async function imagemCidade(p: CartaoCidade): Promise<Blob> {
  const [[c, x], fotos] = await Promise.all([tela(), Promise.all(p.itens.map((i) => carregarFoto(i.foto)))]);
  faixa(x, 0);
  x.fillStyle = SUAVE;
  x.font = `400 38px ${TEXTO}`;
  x.fillText('Plantas nativas para plantar em', M, 78);
  const nome = titulo(x, p.cidade.toLocaleUpperCase('pt-BR'), L - 2 * M, 1, 112, 52);
  x.fillStyle = TINTA;
  x.fillText(umaLinha(x, nome.linhas.join(' '), L - 2 * M), M, 92 + nome.tamanho * 0.8);
  x.font = `700 36px ${TEXTO}`;
  x.fillText(p.bioma, M, 92 + nome.tamanho * 0.8 + 54);

  // três colunas, foto quadrada; com três plantas ou menos, uma fileira de fotos em pé
  const topo = 270;
  const vao = 28;
  const w = (L - 2 * M - 2 * vao) / 3;
  const medir = (t: string) => x.measureText(t).width;
  const fileiras = Math.ceil(p.itens.length / 3);
  const h = (A - 150 - topo) / fileiras;
  const altoFoto = fileiras === 1 ? 560 : 284;
  p.itens.forEach((it, i) => {
    const px = M + (i % 3) * (w + vao);
    let y = topo + Math.floor(i / 3) * h;
    porFoto(x, fotos[i], px, y, w, altoFoto);
    x.strokeStyle = TINTA;
    x.lineWidth = 2;
    x.strokeRect(px, y, w, altoFoto);
    y += altoFoto;
    x.fillStyle = TINTA;
    const nomeIt = titulo(x, it.nome, w, 2, 40, 28);
    y = escrever(x, nomeIt.linhas.slice(0, 2).map((l) => umaLinha(x, l, w)), px, y + 40, 37);
    // encolhe em vez de cortar: "até 1,…" enganaria
    for (let t = 25; t >= 17; t--) {
      x.font = `400 ${t}px ${TEXTO}`;
      if (medir(it.linha) <= w) break;
    }
    x.fillText(umaLinha(x, it.linha, w), px, y - 6);
    if (!fotos[i]) return;
    x.fillStyle = SUAVE;
    x.font = `400 19px ${TEXTO}`;
    escrever(x, quebrar(it.credito, w, medir).slice(0, 2), px, y + 21, 22);
  });
  rodape(x, p.total > p.itens.length ? `Veja as ${p.total} plantas em` : 'Veja como cuidar em');
  return jpeg(c);
}

export type Pedido = { gerar: () => Promise<Blob>; arquivo: string; alt: string; texto: string };

/** Abre o quadro, desenha e deixa a pessoa ver a imagem antes de mandar. */
export async function abrirImagem(pedido: Pedido): Promise<void> {
  const d = document.querySelector<HTMLDialogElement>('[data-imagem]');
  if (!d || d.open) return;
  const img = q<HTMLImageElement>(d, '[data-i-img]');
  const estado = q<HTMLElement>(d, '[data-i-estado]');
  const mandar = q<HTMLButtonElement>(d, '[data-i-mandar]');
  const baixar = q<HTMLAnchorElement>(d, '[data-i-baixar]');
  img.hidden = mandar.hidden = baixar.hidden = true;
  estado.textContent = 'Fazendo a imagem…';
  d.showModal();
  let endereco = '';
  let aberto = true;
  d.addEventListener('close', () => {
    aberto = false;
    mandar.onclick = null;
    if (endereco) URL.revokeObjectURL(endereco);
    img.removeAttribute('src');
  }, { once: true });
  try {
    const blob = await pedido.gerar();
    if (!aberto) return;
    endereco = URL.createObjectURL(blob);
    img.src = endereco;
    img.alt = pedido.alt;
    baixar.href = endereco;
    baixar.download = pedido.arquivo;
    const dados: ShareData = { files: [new File([blob], pedido.arquivo, { type: blob.type })], text: pedido.texto };
    img.hidden = baixar.hidden = false;
    mandar.hidden = !navigator.canShare?.(dados);
    estado.textContent = '';
    mandar.onclick = async () => {
      try {
        await navigator.share(dados);
      } catch (e) {
        if ((e as Error).name !== 'AbortError') estado.textContent = 'Não deu para mandar por aqui. Baixe a imagem e mande pela conversa.';
      }
    };
  } catch {
    if (aberto) estado.textContent = 'Não deu para fazer a imagem. Confira a conexão e tente de novo.';
  }
}
