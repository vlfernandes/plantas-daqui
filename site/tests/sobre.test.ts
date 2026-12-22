import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { textoRegraCalcada } from '../src/lib/calcada';
import {
  agruparFontes,
  CALCADA_RESSALVAS,
  juntarFontes,
  letraIndice,
  mesAno,
  rotuloData,
  REGRA_CURADA,
  REGRA_PETS,
  regraCalcada,
} from '../src/lib/sobre';
import type { Versao } from '../src/lib/sobre';
import type { Fonte } from '../src/lib/tipos';

const ler = (c: string) => JSON.parse(readFileSync(new URL(c, import.meta.url), 'utf-8')) as Fonte[];
const fichas = ler('../dados/fontes.json');
const regras = ler('../dados/fontes-regras.json');
const todas = juntarFontes(fichas, regras);
const ids = new Set(todas.map((f) => f.id));

describe('regras da página Sobre', () => {
  const frases = [...REGRA_CURADA, ...REGRA_PETS, ...regraCalcada(), ...CALCADA_RESSALVAS];

  it('toda frase tem fonte, e toda fonte citada existe', () => {
    for (const f of frases) {
      expect(f.citacoes.length, f.texto).toBeGreaterThan(0);
      for (const c of f.citacoes) expect(ids.has(c.id), c.id).toBe(true);
    }
  });

  it('pets cita ASPCA e MSD', () => {
    expect(REGRA_PETS.flatMap((f) => f.citacoes.map((c) => c.id))).toEqual(['aspca-plantas', 'msd-vet-plantas']);
  });

  it('calçada usa os textos de lib/calcada.ts (uma só fonte dos números)', () => {
    expect(regraCalcada().map((f) => f.texto)).toEqual(textoRegraCalcada());
  });
});

describe('lista de fontes', () => {
  it('junta sem repetir e inclui as fontes só das regras', () => {
    expect(todas.length).toBe(ids.size);
    expect(todas.length).toBeGreaterThanOrEqual(fichas.length);
    expect(ids.has('rio-fpj-norma-plantio')).toBe(true);
  });

  it('letra do índice ignora acento e aspas', () => {
    expect(letraIndice('Árvores do Brasil')).toBe('A');
    expect(letraIndice("'Arborização Urbana Viária'")).toBe('A');
    expect(letraIndice('“Ébano”')).toBe('E');
    expect(letraIndice('100 espécies')).toBe('#');
  });

  it('agrupa em ordem alfabética, sem perder nenhuma', () => {
    const g = agruparFontes(todas);
    expect(g.flatMap((x) => x.fontes)).toHaveLength(todas.length);
    const letras = g.map((x) => x.letra).filter((l) => l !== '#');
    expect(letras).toEqual([...letras].sort());
  });
});

describe('de quando são os dados', () => {
  it('formata a data ISO como mês abreviado e ano', () => {
    expect(mesAno('2026-12-22')).toBe('dez. 2026');
    expect(mesAno('2019-10-01')).toBe('out. 2019');
    expect(mesAno('2026-05-03')).toBe('mai. 2026');
    expect(mesAno('2026-03-31')).toBe('mar. 2026');
  });

  it('escreve o que a data significa', () => {
    expect(rotuloData('baixada', '2026-12-20')).toBe('baixamos em dez. 2026');
    expect(rotuloData('edicao', '2019-10-01')).toBe('edição de out. 2019');
    expect(rotuloData('consultada', '2026-12-20')).toBe('consultamos em dez. 2026');
    expect(rotuloData('revisada', '2026-12-21')).toBe('revisamos em dez. 2026');
    expect(rotuloData('atualizada', '2026-12-22')).toBe('atualizamos em dez. 2026');
  });

  it('versoes.json tem datas ISO, ids únicos e link', () => {
    const v = JSON.parse(readFileSync(new URL('../dados/versoes.json', import.meta.url), 'utf-8')) as {
      id: string; nome: string; tipo: string; data: string; url: string;
    }[];
    expect(v.length).toBeGreaterThan(0);
    expect(new Set(v.map((x) => x.id)).size).toBe(v.length);
    for (const x of v) {
      expect(x.data, x.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(x.url, x.id).toBeTruthy();
      expect(rotuloData(x.tipo as Versao['tipo'], x.data), x.id).toMatch(/^[a-zçãõ]+ (em|de) /);
      expect(mesAno(x.data), x.id).toMatch(/^[a-zç]{3,4}\. \d{4}$/);
    }
  });
});
