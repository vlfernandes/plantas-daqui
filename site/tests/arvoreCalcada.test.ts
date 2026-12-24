import { describe, expect, it } from 'vitest';
import curadas from '../dados/curadas.json';
import fontesJson from '../dados/fontes.json';
import municipiosJson from '../dados/municipios.json';
import {
  CIDADE_DO_GUIA,
  escreverEstado,
  gruposDaRegra,
  guiasPorCidade,
  lerEstado,
  separarParaCidade,
  textoCabe,
} from '../src/lib/arvoreCalcada';
import { LARGURAS, passaCalcada } from '../src/lib/calcada';
import { biomasPorUf } from '../src/lib/regiao';
import type { Campo, Fonte, Municipio, PlantaResumo } from '../src/lib/tipos';

const fontes = fontesJson as Fonte[];
const municipios = municipiosJson as Municipio[];
const plantas = curadas as PlantaResumo[];

const m = (n: string, uf: string, b: Municipio['b']): Municipio => ({ g: 1, n, uf, b, lat: 0, lon: 0 });
const p = (slug: string, extra: Partial<PlantaResumo> = {}) =>
  ({
    slug,
    estados: ['SP'],
    biomas: ['Mata Atlântica'],
    calcada_fio_ok: true,
    calcada_largura_min: 1.9,
    ...extra,
  }) as PlantaResumo;

describe('separarParaCidade', () => {
  const uf = { SP: ['Mata Atlântica', 'Cerrado'] as Municipio['b'] };
  const comFio = { temFio: true, largura: 3 };

  it('só nativas do estado e de algum bioma da cidade, e que cabem na calçada', () => {
    const r = separarParaCidade(
      [
        p('cabe'),
        p('outro-estado', { estados: ['BA'] }),
        p('outro-bioma', { biomas: ['Caatinga'] }),
        p('grande', { calcada_fio_ok: false, calcada_largura_min: 5 }),
        p('sem-dados', { calcada_fio_ok: false, calcada_largura_min: null }),
      ],
      m('X', 'SP', ['Mata Atlântica']),
      comFio,
      [],
      uf.SP,
    );
    expect(r.guia).toEqual([]);
    expect(r.outras).toEqual([]);
    expect(r.confirmadas.map((x) => x.slug)).toEqual(['cabe']);
  });

  it('as do guia da cidade vêm antes e não se repetem', () => {
    const r = separarParaCidade([p('a'), p('b')], m('X', 'SP', ['Mata Atlântica']), comFio, ['b', 'nem-existe'], uf.SP);
    expect(r.guia.map((x) => x.slug)).toEqual(['b']);
    expect(r.confirmadas.map((x) => x.slug)).toEqual(['a']);
  });

  it('guia da cidade não passa por cima de estado, bioma nem da regra da calçada', () => {
    const r = separarParaCidade(
      [p('a', { estados: ['BA'] }), p('b', { calcada_fio_ok: false })],
      m('X', 'SP', ['Mata Atlântica']),
      comFio,
      ['a', 'b'],
      uf.SP,
    );
    expect([...r.guia, ...r.confirmadas, ...r.outras]).toEqual([]);
  });

  it('cidade de um bioma só: planta que no estado também é de outro bioma fica no segundo grupo', () => {
    const dois = p('dois', { biomas: ['Mata Atlântica', 'Cerrado'] });
    const um = m('X', 'SP', ['Mata Atlântica']);
    expect(separarParaCidade([dois], um, comFio, [], uf.SP).outras).toHaveLength(1);
    // a cidade tem os dois biomas: não há dúvida
    expect(separarParaCidade([dois], m('Y', 'SP', ['Mata Atlântica', 'Cerrado']), comFio, [], uf.SP).confirmadas).toHaveLength(1);
  });

  it('calçada estreita demais: nada', () => {
    const r = separarParaCidade([p('a')], m('X', 'SP', ['Mata Atlântica']), { temFio: false, largura: 1.5 }, ['a'], uf.SP);
    expect([...r.guia, ...r.confirmadas, ...r.outras]).toEqual([]);
  });

  it('com os dados de verdade, toda cidade com 1,90 m ou mais tem ao menos uma opção', () => {
    const porUf = biomasPorUf(municipios);
    const vistos = new Set<string>();
    for (const c of municipios) {
      const chave = `${c.uf}|${c.b.join()}`;
      if (!c.b.length || vistos.has(chave)) continue;
      vistos.add(chave);
      for (const temFio of [true, false])
        for (const largura of LARGURAS.slice(1)) {
          const r = separarParaCidade(plantas, c, { temFio, largura }, [], porUf[c.uf]);
          expect(r.confirmadas.length + r.outras.length, `${chave} ${temFio} ${largura}`).toBeGreaterThan(0);
        }
    }
  });
});

describe('guias das cidades', () => {
  const campo = (valor: unknown, id: string, local = 'p. 1'): Campo<unknown> => ({
    valor,
    confianca: 'uma_fonte',
    citacoes: [{ fonte: fontes.findIndex((f) => f.id === id), local }],
  });
  const g = CIDADE_DO_GUIA['sp-arborizacao'];

  it('cada guia existe nas fontes e é da cidade certa', () => {
    const nomes = new Map(municipios.map((c) => [c.g, c.n]));
    for (const [id, geo] of Object.entries(CIDADE_DO_GUIA)) {
      const f = fontes.find((x) => x.id === id);
      expect(f, id).toBeDefined();
      expect(`${f!.titulo} ${f!.autor}`, id).toContain(nomes.get(geo));
    }
  });

  it('junta por cidade só as plantas aptas', () => {
    const r = guiasPorCidade(
      [
        { slug: 'a', campos: { calcada: campo('apta', 'sp-arborizacao') } },
        { slug: 'b', campos: { calcada: campo('nao_recomendada', 'sp-arborizacao') } },
        { slug: 'c', campos: {} },
      ],
      fontes,
    );
    expect(r).toEqual({ [g]: ['a'] });
  });

  it('lista de "potenciais" não é indicação do guia', () => {
    const r = guiasPorCidade([{ slug: 'a', campos: { calcada: campo('apta', 'sp-arborizacao', 'Tabela 05 (Potenciais), p. 30') } }], fontes);
    expect(r).toEqual({});
  });
});

describe('estado na URL', () => {
  it('vai e volta', () => {
    const e = { g: 3550308, fio: true, largura: 1.9 };
    expect(lerEstado(escreverEstado(e))).toEqual(e);
    expect(lerEstado(escreverEstado({ fio: false }))).toEqual({ fio: false });
    expect(escreverEstado({})).toBe('');
  });
  it('valor inventado é ignorado', () => {
    expect(lerEstado('?m=abc&fio=talvez&largura=7')).toEqual({});
  });
});

describe('textoCabe', () => {
  it('diz o porte que cabe, pela mesma regra do filtro', () => {
    expect(textoCabe({ temFio: false, largura: 1.5 })).toBe('Não cabe árvore');
    expect(textoCabe({ temFio: true, largura: 5 })).toBe('Cabe árvore de até 5 m de altura');
    expect(textoCabe({ temFio: false, largura: 1.9 })).toBe('Cabe árvore de até 5 m de altura');
    expect(textoCabe({ temFio: false, largura: 3 })).toBe('Cabe árvore de até 10 m de altura');
    expect(textoCabe({ temFio: false, largura: 5 })).toBe('Cabe até árvore grande');
  });
});

describe('gruposDaRegra (lista completa, sem JavaScript)', () => {
  it('cada planta de calçada aparece uma vez, no grupo da menor calçada em que cabe', () => {
    const grupos = gruposDaRegra(plantas);
    const slugs = grupos.flatMap((x) => x.plantas.map((q) => q.slug));
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs.length).toBe(plantas.filter((q) => LARGURAS.some((largura) => passaCalcada(q, { temFio: false, largura }))).length);
    expect(grupos[0].plantas.every((q) => q.calcada_fio_ok)).toBe(true);
    expect(grupos.every((x) => x.plantas.length > 0)).toBe(true);
  });
});
