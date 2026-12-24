// A foto principal de cada ficha tem uma cópia leve no próprio site (scripts/fotos_nossas.mjs): ~90 KB
// contra ~500 KB ou mais da versão grande do iNaturalist. Se a cópia falhar (navegador sem AVIF, foto
// recém-trocada), a imagem volta sozinha para a do iNaturalist.
import { url } from './rotas';

const INAT = /^https:\/\/inaturalist-open-data\.s3\.amazonaws\.com\/photos\/(\d+)\/[a-z]+\.(?:jpe?g|png)$/i;

export const idFoto = (u: string): string | null => INAT.exec(u)?.[1] ?? null;

export function fotoNossa(u: string, tamanho: 'grande' | 'mini' = 'grande'): string | null {
  const id = idFoto(u);
  return id && url(`fotos/${tamanho === 'mini' ? 'mini/' : ''}${id}.avif`);
}

/** Põe a cópia leve na imagem, com a do iNaturalist (`reserva`) de reserva. Só para fotos principais. */
export function usarFotoNossa(img: HTMLImageElement, u: string, tamanho: 'grande' | 'mini', reserva: string): void {
  const nossa = fotoNossa(u, tamanho);
  if (nossa) img.addEventListener('error', () => (img.src = reserva), { once: true });
  img.src = nossa ?? reserva;
}
