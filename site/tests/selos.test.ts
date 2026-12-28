import { describe, expect, it } from 'vitest';
import { seloCuidado, selosDestaque } from '../src/lib/selos';
import type { PlantaResumo } from '../src/lib/tipos';
import curadas from '../dados/curadas.json';

const nada = { cuidado: [], ameacada: null, endemica: false, espinhos: false, cresce_rapido: false };

describe('selosDestaque', () => {
  it('sem dado, sem selo', () => {
    expect(selosDestaque(nada)).toEqual([]);
  });

  it('cuidado primeiro, depois ameaçada, espinhos, só no Brasil e cresce rápido', () => {
    const s = selosDestaque({ cuidado: ['pessoas', 'pets'], ameacada: 'CR', endemica: true, espinhos: true, cresce_rapido: true });
    expect(s.map((x) => x.id)).toEqual(['cuidado', 'ameacada', 'espinhos', 'brasil', 'rapido']);
    expect(s[1].completo).toBe('Ameaçada de extinção no Brasil (criticamente em perigo)');
  });

  it('cuidado diz a quem', () => {
    expect(seloCuidado(['pets'])?.curto).toBe('cuidado: pets');
    expect(seloCuidado(['pessoas', 'pets'])?.curto).toBe('cuidado: pessoas e pets');
    expect(seloCuidado([])).toBeNull();
  });

  it('nas publicadas, ameaçada só leva categoria de ameaça da portaria', () => {
    const cats = new Set((curadas as PlantaResumo[]).map((p) => p.ameacada));
    cats.delete(null);
    expect([...cats].sort()).toEqual(['CR', 'EN', 'VU']);
  });
});
