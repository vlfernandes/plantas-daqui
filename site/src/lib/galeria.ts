// Galeria de fotos: contas do deslizar de lado (visualizador da ficha e cartões do explorar), a foto em
// uma linha de texto para o JSON do explorar e o link do Google Imagens.
import { creditoFoto } from './rotulos';
import type { Foto } from './tipos';

/** Índice da foto que ocupa a maior parte do trilho. */
export function indiceVisivel(rolagem: number, largura: number, total: number): number {
  if (!(largura > 0) || total < 1) return 0;
  return Math.min(total - 1, Math.max(0, Math.round(rolagem / largura)));
}

/** A foto `d` passos adiante (ou atrás), sem dar a volta. */
export function passar(i: number, d: number, total: number): number {
  return Math.min(total - 1, Math.max(0, i + d));
}

/** As fotos a ter carregadas: a que se vê e as duas do lado. */
export function vizinhas(i: number, total: number): number[] {
  return [i, i + 1, i - 1].filter((x) => x >= 0 && x < total);
}

export const textoContador = (i: number, total: number): string => `${i + 1} de ${total}`;

/** Busca de imagens pelo nome científico (o popular traz outras plantas). */
export function linkGoogleImagens(cientifico: string): string {
  return `https://www.google.com/search?${new URLSearchParams({ udm: '2', q: cientifico })}`;
}

/* ---------- foto em uma linha ---------- */

export type FotoVista = { url: string; credito: string; origem: string };

const URL_INAT = /^https:\/\/inaturalist-open-data\.s3\.amazonaws\.com\/photos\/(\d+)\/medium\.(jpe?g|png)$/i;
const ORIGEM_INAT = 'https://www.inaturalist.org/photos/';

/**
 * "108812961.jpg Foto: Ana · CC BY": o endereço e a página da foto saem do número. São ~3.200 fotos no
 * explorar; por extenso, cada uma repetiria 130 caracteres iguais. Fora do padrão, vai o objeto inteiro.
 */
export function compactarFoto(foto: Foto): string | FotoVista {
  const credito = creditoFoto(foto);
  const m = URL_INAT.exec(foto.url);
  if (!m || foto.origem !== ORIGEM_INAT + m[1]) return { url: foto.url, credito, origem: foto.origem };
  return `${m[1]}.${m[2]} ${credito.replace(/^Foto: /, '')}`;
}

export function abrirFoto(f: string | FotoVista): FotoVista {
  if (typeof f !== 'string') return f;
  const espaco = f.indexOf(' ');
  const [id, ext] = f.slice(0, espaco).split('.');
  return {
    url: `https://inaturalist-open-data.s3.amazonaws.com/photos/${id}/medium.${ext}`,
    credito: `Foto: ${f.slice(espaco + 1)}`,
    origem: ORIGEM_INAT + id,
  };
}
