import { describe, expect, it } from 'vitest';
import {
  biomaEscolhido,
  biomasPorUf,
  contagensPorRegiao,
  ordenarRegiao,
  plantasDaRegiao,
  separarConfirmadas,
} from '../src/lib/regiao';
import type { PlantaResumo } from '../src/lib/tipos';
import curadas from '../dados/curadas.json';
import municipios from '../dados/municipios.json';
import type { Municipio } from '../src/lib/tipos';

const p = (slug: string, estados: string[], biomas: PlantaResumo['biomas']) =>
  ({ slug, estados, biomas }) as PlantaResumo;

describe('plantasDaRegiao', () => {
  const lista = [
    p('a', ['PR', 'SP'], ['Mata Atlântica']),
    p('b', ['PR'], ['Cerrado']),
    p('c', ['SC'], ['Mata Atlântica']),
    p('d', ['SP', 'PR'], ['Cerrado', 'Mata Atlântica']),
  ];
  it('exige UF e bioma ao mesmo tempo, mantendo a ordem', () => {
    expect(plantasDaRegiao(lista, 'PR', 'Mata Atlântica').map((x) => x.slug)).toEqual(['a', 'd']);
  });
  it('devolve [] quando nada casa ou a lista é vazia', () => {
    expect(plantasDaRegiao(lista, 'AC', 'Amazônia')).toEqual([]);
    expect(plantasDaRegiao([], 'PR', 'Cerrado')).toEqual([]);
  });
  it('não altera a entrada', () => {
    const copia = [...lista];
    plantasDaRegiao(lista, 'PR', 'Cerrado');
    expect(lista).toEqual(copia);
  });
  it('com dados reais, todo resultado lista UF e bioma', () => {
    const r = plantasDaRegiao(curadas as PlantaResumo[], 'PR', 'Mata Atlântica');
    expect(r.length).toBeGreaterThan(0);
    for (const x of r) {
      expect(x.estados).toContain('PR');
      expect(x.biomas).toContain('Mata Atlântica');
    }
  });
});

describe('biomaEscolhido', () => {
  it('usa o bioma do parâmetro se for do município', () => {
    expect(biomaEscolhido(['Pantanal', 'Cerrado'], 'cerrado')).toBe('Cerrado');
  });
  it('senão, o predominante (primeiro)', () => {
    expect(biomaEscolhido(['Pantanal', 'Cerrado'], 'pampa')).toBe('Pantanal');
    expect(biomaEscolhido(['Pantanal', 'Cerrado'], null)).toBe('Pantanal');
    expect(biomaEscolhido(['Pantanal'], 'nada')).toBe('Pantanal');
  });
  it('município sem bioma: null', () => {
    expect(biomaEscolhido([], 'cerrado')).toBeNull();
  });
});

describe('biomasPorUf', () => {
  it('junta os biomas dos municípios de cada UF, na ordem fixa dos biomas', () => {
    const r = biomasPorUf([
      { uf: 'PR', b: ['Mata Atlântica'] },
      { uf: 'PR', b: ['Cerrado', 'Mata Atlântica'] },
      { uf: 'AC', b: ['Amazônia'] },
    ]);
    expect(r).toEqual({ AC: ['Amazônia'], PR: ['Cerrado', 'Mata Atlântica'] });
  });
  it('com dados reais, o PR tem Mata Atlântica e Cerrado', () => {
    const r = biomasPorUf(municipios as Municipio[]);
    expect(r.PR).toEqual(expect.arrayContaining(['Mata Atlântica', 'Cerrado']));
    expect(Object.keys(r)).toHaveLength(27);
  });
});

describe('separarConfirmadas', () => {
  const lista = [
    p('pequi', ['PR'], ['Cerrado', 'Mata Atlântica']),
    p('grumixama', ['PR'], ['Mata Atlântica']),
    p('pitanga', ['PR'], ['Caatinga', 'Mata Atlântica', 'Pampa']),
    p('ipe', ['PR'], ['Cerrado', 'Mata Atlântica', 'Pantanal']),
  ];
  it('confirma quando o bioma escolhido é o único da planta entre os biomas da UF', () => {
    const r = separarConfirmadas(lista, 'Mata Atlântica', ['Cerrado', 'Mata Atlântica']);
    expect(r.confirmadas.map((x) => x.slug)).toEqual(['grumixama', 'pitanga']);
    expect(r.outras.map((x) => x.slug)).toEqual(['pequi', 'ipe']);
  });
  it('UF de um bioma só: todas confirmadas, na ordem', () => {
    const r = separarConfirmadas(lista, 'Mata Atlântica', ['Mata Atlântica']);
    expect(r.confirmadas.map((x) => x.slug)).toEqual(['pequi', 'grumixama', 'pitanga', 'ipe']);
    expect(r.outras).toEqual([]);
  });
  it('UF desconhecida: nada confirmado', () => {
    expect(separarConfirmadas(lista, 'Mata Atlântica', undefined).confirmadas).toEqual([]);
  });
});

describe('ordenarRegiao', () => {
  it('confirmadas primeiro, ordem de fauna mantida em cada grupo; total = todas da região', () => {
    const lista = [
      p('a', ['PR'], ['Cerrado', 'Mata Atlântica']),
      p('b', ['PR'], ['Mata Atlântica']),
      p('c', ['SC'], ['Mata Atlântica']),
      p('d', ['PR'], ['Mata Atlântica', 'Pampa']),
    ];
    const r = ordenarRegiao(lista, 'PR', 'Mata Atlântica', ['Cerrado', 'Mata Atlântica']);
    expect(r.lista.map((x) => x.slug)).toEqual(['b', 'd', 'a']);
    expect(r.confirmadas).toBe(2);
  });
  it('com dados reais: em Curitiba (PR, Mata Atlântica) o pequizeiro não abre a lista', () => {
    const ufs = biomasPorUf(municipios as Municipio[]);
    const r = ordenarRegiao(curadas as PlantaResumo[], 'PR', 'Mata Atlântica', ufs.PR);
    expect(r.lista).toHaveLength(plantasDaRegiao(curadas as PlantaResumo[], 'PR', 'Mata Atlântica').length);
    const pos = r.lista.findIndex((x) => x.slug === 'pequizeiro');
    expect(pos).toBeGreaterThanOrEqual(r.confirmadas);
    expect(r.confirmadas).toBeGreaterThan(0);
  });
});

describe('contagensPorRegiao (o número do botão do início, calculado no build)', () => {
  const ufs = biomasPorUf(municipios as Municipio[]);
  const contagens = contagensPorRegiao(curadas as PlantaResumo[], ufs);

  it('é o mesmo total da lista de /onde/, em todas as UFs e biomas', () => {
    for (const [uf, biomas] of Object.entries(ufs)) {
      for (const b of biomas) {
        expect(contagens[uf][b], `${uf} ${b}`).toBe(ordenarRegiao(curadas as PlantaResumo[], uf, b, biomas).lista.length);
      }
      expect(Object.keys(contagens[uf])).toHaveLength(biomas.length);
    }
  });
  it('todo município acha a sua contagem', () => {
    for (const m of municipios as Municipio[]) for (const b of m.b) expect(contagens[m.uf][b], `${m.n}-${m.uf}`).toBeGreaterThan(0);
  });
});
