import { existsSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import curadas from '../dados/curadas.json';
import nossas from '../dados/fotos-nossas.json';
import { fotoNossa, idFoto } from '../src/lib/fotoNossa';

const INAT = 'https://inaturalist-open-data.s3.amazonaws.com/photos/123/medium.jpeg';

describe('cópia leve da foto principal', () => {
  it('sai do número da foto do iNaturalist', () => {
    expect(idFoto(INAT)).toBe('123');
    expect(fotoNossa(INAT)).toMatch(/\/fotos\/123\.avif$/);
    expect(fotoNossa(INAT, 'mini')).toMatch(/\/fotos\/mini\/123\.avif$/);
  });
  it('fora do padrão não inventa endereço', () => {
    expect(fotoNossa('https://x/photos/1/medium.jpg')).toBeNull();
  });
  it('toda foto principal tem as duas cópias (senão: node scripts/fotos_nossas.mjs)', () => {
    const lista = new Set(nossas as number[]);
    const faltam = curadas
      .filter((p) => p.foto && idFoto(p.foto.url))
      .filter((p) => {
        const id = idFoto(p.foto!.url)!;
        return !lista.has(Number(id)) || ['', 'mini/'].some((d) => !existsSync(new URL(`../public/fotos/${d}${id}.avif`, import.meta.url)));
      })
      .map((p) => p.slug);
    expect(faltam).toEqual([]);
  });
  it('cópias leves de verdade', () => {
    const pesadas = (nossas as number[]).filter((id) => statSync(new URL(`../public/fotos/mini/${id}.avif`, import.meta.url)).size > 40_000);
    expect(pesadas).toEqual([]);
  });
});
