import { describe, expect, it } from 'vitest';
import curadas from '../dados/curadas.json';
import { cartaoPlanta, itensCidade, quebrar, recorte } from '../src/lib/imagem';
import type { PlantaResumo } from '../src/lib/tipos';

const plantas = curadas as PlantaResumo[];
const base = { ...plantas.find((p) => p.foto)!, popular: 'pitangueira', tipo: 'arvore', porte_m: 6, luz: ['sol_pleno'], cuidado: [] } as PlantaResumo;

describe('imagem para WhatsApp', () => {
  it('não leva "sem dados" nem "null"', () => {
    for (const p of plantas) {
      const c = cartaoPlanta(p);
      expect(`${c.nome} ${c.dados} ${c.onde}`).not.toMatch(/sem dados|null|undefined/);
      expect(c.dados).toBeTruthy();
    }
    expect(cartaoPlanta({ ...base, porte_m: null, luz: null }).dados).toBe('Árvore');
    expect(cartaoPlanta(base).dados).toBe('Árvore · até 6 m · sol pleno');
  });
  it('planta que faz mal leva o aviso nas duas imagens', () => {
    const p: PlantaResumo = { ...base, cuidado: ['pessoas', 'pets'] };
    expect(cartaoPlanta(p).cuidado).toBe('Cuidado: pode fazer mal a pessoas e pets');
    expect(itensCidade([p])[0].linha).toBe('Cuidado: pessoas e pets');
    expect(cartaoPlanta(base).cuidado).toBe('');
  });
  it('toda foto leva crédito com licença', () => {
    for (const p of plantas) if (p.foto) expect(cartaoPlanta(p).credito).toMatch(/^Foto: .+ · CC/);
  });
  it('cidade: no máximo seis, só com foto, na ordem da lista', () => {
    const l = itensCidade([{ ...base, foto: null, slug: 'sem' }, ...plantas.filter((p) => p.foto).slice(0, 8)]);
    expect(l).toHaveLength(6);
    expect(l.map((i) => i.slug)).toEqual(plantas.filter((p) => p.foto).slice(0, 6).map((p) => p.slug));
  });
  it('quebra e recorte', () => {
    const medir = (s: string) => s.length;
    expect(quebrar('aa bb cc', 5, medir)).toEqual(['aa bb', 'cc']);
    expect(quebrar('palavrona x', 4, medir)).toEqual(['palavrona', 'x']);
    expect(recorte(200, 100, 50, 50)).toEqual([50, 0, 100, 100]);
  });
});
