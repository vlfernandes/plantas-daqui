import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { readdirSync, readFileSync } from 'node:fs';
import { blocosPublicados, LIMITE_BLOCO_BYTES, nomeDaFicha, publicarBlocos } from '../src/lib/blocosBusca';
import { buscar, caminhoBloco, ranquear } from '../src/lib/busca';
import type { EntradaBusca } from '../src/lib/tipos';

const pasta = join(__dirname, '..', 'dados', 'busca');
const original = (chave: string) => JSON.parse(readFileSync(join(pasta, `${chave}.json`), 'utf-8')) as EntradaBusca[];
const pub = blocosPublicados(pasta);
const bytes = (v: unknown) => Buffer.byteLength(JSON.stringify(v), 'utf-8');

describe('blocos de busca publicados', () => {
  it(`nenhum arquivo passa de ${LIMITE_BLOCO_BYTES / 1000} KB`, () => {
    for (const [k, v] of pub.arquivos) expect(bytes(v), k).toBeLessThanOrEqual(LIMITE_BLOCO_BYTES);
  });

  it('os blocos grandes (ca, pa, ma…) foram divididos', () => {
    expect(Object.keys(pub.divididos)).toEqual(expect.arrayContaining(['ca', 'pa', 'ma', 'pi']));
  });

  it('os sub-blocos de um prefixo dividido somam o bloco original', () => {
    for (const [p, subs] of Object.entries(pub.divididos)) {
      const juntos = subs.flatMap((k) => pub.arquivos.get(k)!);
      expect(juntos.length, p).toBe(original(p).length);
    }
  });

  it('nenhuma chave de sub-bloco coincide com um bloco de 2 letras que não é dividido', () => {
    const normais = readdirSync(pasta).map((n) => n.slice(0, -5));
    const subs = Object.values(pub.divididos).flat();
    expect(subs.filter((k) => normais.includes(k))).toEqual([]);
  });

  it('"pitanga" pelos arquivos publicados: pitangueira primeiro', async () => {
    const divididos = new Set(Object.keys(pub.divididos));
    const carregar = async (t: string) => pub.arquivos.get(caminhoBloco(t, divididos).replace(/^dados\/busca\/|\.json$/g, '')) ?? [];
    const r = await buscar('pitanga', carregar);
    expect(r[0].s).toBe('pitangueira');
    // o mesmo ranking que o bloco inteiro daria
    expect(r.map((e) => e.id)).toEqual(ranquear(original('pi'), 'pitanga').map((e) => e.id));
  });

  const carregarPublicado = async (t: string) =>
    pub.arquivos.get(caminhoBloco(t, new Set(Object.keys(pub.divididos))).replace(/^dados\/busca\/|\.json$/g, '')) ?? [];

  it('"br" pelos arquivos publicados: bromélias com ficha antes das frutíferas que só casam por variedade', async () => {
    const r = await buscar('br', carregarPublicado);
    const ultimaBromelia = r.map((e) => e.t.startsWith('bromelia') && e.c === 1).lastIndexOf(true);
    expect(ultimaBromelia).toBeGreaterThanOrEqual(0);
    expect(r.findIndex((e) => e.s === 'cajueiro')).toBeGreaterThan(ultimaBromelia);
  });

  it('"jabuticaba" e "caju" pelos arquivos publicados: a curada primeiro, com o nome da ficha', async () => {
    const jab = await buscar('jabuticaba', carregarPublicado);
    expect(jab[0].s).toBe('jabuticabeira');
    expect(jab[0].p).toBe('jabuticabeira');
    expect(jab[0].t).toBe('jabuticaba'); // pelo popular do sinônimo, não por uma variedade
    expect(jab[0].v).toBeUndefined();
    const caju = await buscar('caju', carregarPublicado);
    expect(caju[0].s).toBe('cajueiro');
    expect(caju[0].p).toBe('cajueiro');
  });

  it('"jabuticaba sabara" pelos arquivos publicados: a jabuticabeira, como variedade', async () => {
    const r = await buscar('jabuticaba sabara', carregarPublicado);
    expect(r[0].s).toBe('jabuticabeira');
    expect(r[0].v).toBe('sabará');
  });

  it('a lista do topo de 2 letras é o ranking do bloco inteiro', () => {
    expect(pub.arquivos.get('ca')!.map((e) => e.id)).toEqual(ranquear(original('ca'), 'ca').map((e) => e.id));
  });

  it('curada publicada leva o nome popular da ficha', () => {
    const e = { t: 'cortaderia selloana', id: 1, s: 'capim-dos-pampas', c: 1 as const, p: '', ci: 'Cortaderia selloana' };
    expect(nomeDaFicha([e], new Map([['capim-dos-pampas', 'capim-dos-pampas']]))[0].p).toBe('capim-dos-pampas');
    expect(nomeDaFicha([{ ...e, c: 0 }], new Map([['capim-dos-pampas', 'x']]))[0].p).toBe('');
    const cap = [...pub.arquivos.values()].flat().find((x) => x.s === 'capim-dos-pampas' && x.c);
    expect(cap?.p).toBeTruthy();
  });

  it('bloco pequeno sai como veio', () => {
    const r = publicarBlocos([['zz', original('pi').slice(0, 3)]]);
    expect(r.divididos).toEqual({});
    expect(r.arquivos.get('zz')).toHaveLength(3);
  });
});
