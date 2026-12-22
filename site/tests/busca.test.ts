import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  buscar,
  caminhoBloco,
  chavePrefixo,
  codificarIds,
  decodificarIds,
  dividirBloco,
  MIN_TERMO,
  nomeExibido,
  normalizar,
  ranquear,
  rotaEntrada,
  rotuloTambem,
} from '../src/lib/busca';
import type { EntradaBusca } from '../src/lib/tipos';

const ler = <T>(caminho: string): T => JSON.parse(readFileSync(new URL(caminho, import.meta.url), 'utf-8')) as T;

const e = (t: string, id: number, c: 0 | 1 = 0, p = t): EntradaBusca => ({ t, id, s: `s-${id}`, c, p, ci: `Ci ${id}` });

describe('normalizar (igual ao Python de nativas/catalogo.py)', () => {
  const casos = ler<{ entrada: string; saida: string }[]>('./fixtures/normalizar.json');

  it('o fixture gerado pelo pytest tem casos', () => {
    expect(casos.length).toBeGreaterThanOrEqual(30);
  });

  it.each(casos.map((c) => [c.entrada, c.saida]))('%j → %j', (entrada, saida) => {
    expect(normalizar(entrada)).toBe(saida);
  });
});

describe('chavePrefixo (igual a nativas/exportar.py::chave_prefixo)', () => {
  it('primeiros caracteres, fora de a-z0-9 vira _', () => {
    expect(chavePrefixo('pitanga')).toBe('pi');
    expect(chavePrefixo('x tabebuia')).toBe('x_');
    expect(chavePrefixo("sant'ana", 5)).toBe('sant_');
    expect(chavePrefixo('a')).toBe('a');
  });
});

describe('buscar', () => {
  const pi = ler<EntradaBusca[]>('../dados/busca/pi.json');
  const carregarPi = vi.fn(async (t: string) => (t.startsWith('pi') ? pi : []));

  it('"pitanga" traz a pitangueira (curada) primeiro', async () => {
    const r = await buscar('pitanga', carregarPi);
    expect(r[0].s).toBe('pitangueira');
    expect(r[0].c).toBe(1);
  });

  it('acentos e caixa não importam: "PITANGA" = "pitanga"', async () => {
    expect((await buscar('PITANGA', carregarPi)).map((x) => x.id)).toEqual(
      (await buscar('pitanga', carregarPi)).map((x) => x.id),
    );
  });

  it('"pitanga": a pitangueira vem primeiro e o cipó que também se chama pitanga é marcado', async () => {
    const r = await buscar('pitanga', carregarPi);
    expect(r[0].s).toBe('pitangueira');
    expect(r[0].mesmoNome).toBeNull();
    const cipo = r.find((x) => x.s === 'smilax-lutescens');
    expect(cipo?.mesmoNome).toBe('pitanga');
  });

  it('"jabuticabeira" não marca nada', async () => {
    const ja = ler<EntradaBusca[]>('../dados/busca/ja.json');
    const r = await buscar('jabuticabeira', async () => ja);
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((x) => x.mesmoNome === null)).toBe(true);
  });

  it('nomeExibido usa n (com acento) quando existe', () => {
    expect(nomeExibido({ t: 'ipe', n: 'ipê' })).toBe('ipê');
    expect(nomeExibido({ t: 'pitanga' })).toBe('pitanga');
  });

  it(`termo com menos de ${MIN_TERMO} caracteres não busca`, async () => {
    const carregar = vi.fn(async () => pi);
    expect(await buscar('p', carregar)).toEqual([]);
    expect(await buscar('  p  ', carregar)).toEqual([]);
    expect(await buscar('', carregar)).toEqual([]);
    expect(carregar).not.toHaveBeenCalled();
  });

  it('uma espécie aparece uma vez só, pelo melhor nome', async () => {
    const r = await buscar('pitanga', carregarPi);
    const ids = r.map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(r[0].t).toBe('pitanga'); // casou exato, não pelo prefixo "pitangueira"
  });

  it('passa o termo normalizado ao carregador', async () => {
    const carregar = vi.fn(async () => [] as EntradaBusca[]);
    await buscar('  Ipê-Amarelo ', carregar);
    expect(carregar).toHaveBeenCalledWith('ipe amarelo');
  });
});

describe('ranquear', () => {
  it('exato antes de prefixo, mesmo sem ficha', () => {
    const r = ranquear([e('ipe amarelo do cerrado', 1, 1), e('ipe amarelo', 2, 0)], 'ipe amarelo');
    expect(r.map((x) => x.id)).toEqual([2, 1]);
  });

  it('curadas primeiro em empate', () => {
    const r = ranquear([e('aroeira', 1, 0), e('aroeira', 2, 1), e('aroeira', 3, 0)], 'aroeira');
    expect(r.map((x) => x.id)).toEqual([2, 1, 3]);
  });

  it('entre prefixos: com ficha, depois nome mais curto', () => {
    const r = ranquear([e('aroeira vermelha', 1), e('aroeirinha', 2), e('aroeira mansa', 3, 1), e('ar', 4)], 'aroe');
    expect(r.map((x) => x.id)).toEqual([3, 2, 1]);
  });

  it('quem não começa com o termo fica de fora', () => {
    expect(ranquear([e('caju', 1), e('cajueiro', 2), e('acaju', 3)], 'caju').map((x) => x.id)).toEqual([1, 2]);
  });

  it('respeita o limite e o filtro', () => {
    const muitas = Array.from({ length: 50 }, (_, i) => e(`ca${String(i).padStart(2, '0')}`, i));
    expect(ranquear(muitas, 'ca', { limite: 5 })).toHaveLength(5);
    expect(ranquear(muitas, 'ca', { filtro: (x) => x.id % 2 === 0 }).every((x) => x.id % 2 === 0)).toBe(true);
  });
});

describe('blocos divididos (blocos grandes viram sub-blocos de 3 caracteres)', () => {
  it('caminhoBloco: bloco normal ou sub-bloco quando o prefixo foi dividido', () => {
    const divididos = new Set(['ca']);
    expect(caminhoBloco('pitanga', divididos)).toBe('dados/busca/pi.json');
    expect(caminhoBloco('caju', divididos)).toBe('dados/busca/caj.json');
    expect(caminhoBloco('ca', divididos)).toBe('dados/busca/ca.json'); // 2 letras: a lista do topo
    expect(caminhoBloco('ca boi', divididos)).toBe('dados/busca/ca_.json');
    expect(caminhoBloco('x tabebuia', divididos)).toBe('dados/busca/x_.json');
  });

  it('dividirBloco: um sub-bloco por 3 caracteres e nomes de 2 letras em "<prefixo>_"; nada se perde', () => {
    const bloco = [e('caju', 1, 1), e('ca', 2), e('ca boi', 3), e('cajueiro', 4), e('cana', 5)];
    const sub = dividirBloco(bloco);
    expect(Object.keys(sub).sort()).toEqual(['ca_', 'caj', 'can']);
    expect(sub.ca_.map((x) => x.id)).toEqual([2, 3]);
    expect(sub.caj.map((x) => x.id)).toEqual([1, 4]);
    expect(Object.values(sub).flat()).toHaveLength(bloco.length);
  });

  it('a lista do topo de 2 letras é o mesmo ranking do bloco inteiro', async () => {
    const bloco = [e('cajueiro', 1), e('ca', 2), e('cana', 3, 1)];
    const sub = dividirBloco(bloco);
    const todos = Object.values(sub).flat();
    expect(ranquear(todos, 'ca')).toEqual(ranquear(bloco, 'ca'));
  });
});

describe('rotaEntrada e ids de bioma', () => {
  it('curada vai para a ficha; as outras, para o catálogo', () => {
    expect(rotaEntrada({ c: 1, s: 'pitangueira' })).toBe('planta/pitangueira/');
    expect(rotaEntrada({ c: 0, s: 'smilax-lutescens' })).toBe('especie/smilax-lutescens/');
  });

  it('ids por diferença vão e voltam', () => {
    const ids = [643172, 264, 10560, 10561];
    expect(codificarIds(ids)).toEqual([264, 10296, 1, 632611]);
    expect([...decodificarIds(codificarIds(ids))].sort((a, b) => a - b)).toEqual([264, 10560, 10561, 643172]);
  });
});

describe('variedades como apelido da espécie', () => {
  const jabuticabeira = (t: string, n?: string): EntradaBusca => ({
    t, id: 1, s: 'jabuticabeira', c: 1, p: 'jabuticabeira', ci: 'Plinia cauliflora', ...(n ? { n } : {}),
  });
  const entradas = [
    jabuticabeira('jabuticabeira'),
    jabuticabeira('jabuticaba'),
    jabuticabeira('sabara', 'sabará'),
    jabuticabeira('jabuticaba sabara', 'jabuticaba sabará'),
    jabuticabeira('jabuticabeira sabara', 'jabuticabeira sabará'),
  ];
  const carregar = async () => entradas;

  it('"jabuticaba sabara" acha a jabuticabeira, mostrando "jabuticaba sabará"', async () => {
    const r = await buscar('jabuticaba sabara', carregar);
    expect(r[0].id).toBe(1);
    expect(nomeExibido(r[0])).toBe('jabuticaba sabará');
  });

  it('"sabara" acha a jabuticabeira', async () => {
    const r = await buscar('sabara', carregar);
    expect(r[0].id).toBe(1);
    expect(nomeExibido(r[0])).toBe('sabará');
  });
});

describe('variedade na linha do resultado', () => {
  const caju = (t: string, extra: Partial<EntradaBusca> = {}): EntradaBusca => ({
    t, id: 7, s: 'cajueiro', c: 1, p: 'cajueiro', ci: 'Anacardium occidentale', ...extra,
  });

  it('ranquear: no mesmo empate (exato e ficha), apelido de variedade vem depois', () => {
    const entradas = [caju('brs 189', { v: 'BRS 189' }), e('bromelia tocha', 2, 1), e('bromelia balansae', 3, 1)];
    expect(ranquear(entradas, 'br').map((x) => x.id)).toEqual([2, 3, 7]);
    // exato continua na frente
    expect(ranquear([caju('brs 189', { v: 'BRS 189' }), e('brs 1890', 2, 1)], 'brs 189').map((x) => x.id)).toEqual([7, 2]);
  });

  it('rótulo: variedade “BRS 189”, com a grafia da ficha', async () => {
    const [r] = await buscar('brs 189', async () => [caju('brs 189', { v: 'BRS 189' })]);
    expect(rotuloTambem(r)).toBe('variedade “BRS 189”');
  });

  it('rótulo dos outros casos não muda', async () => {
    const [r] = await buscar('caju', async () => [caju('caju')]);
    expect(rotuloTambem(r)).toBe('também conhecida como caju');
    const [p] = await buscar('cajueiro', async () => [caju('cajueiro')]);
    expect(rotuloTambem(p)).toBeNull();
    const rs = await buscar('pitanga', async () => [e('pitanga', 1, 1, 'pitangueira'), e('pitanga', 2, 0, 'cipó')]);
    expect(rotuloTambem(rs[1])).toBe('outra espécie chamada pitanga');
  });

  it('"jabuticaba sabara" acha a jabuticabeira com rótulo de variedade', async () => {
    const jab = (t: string, extra: Partial<EntradaBusca> = {}): EntradaBusca =>
      ({ t, id: 1, s: 'jabuticabeira', c: 1, p: 'jabuticabeira', ci: 'Plinia peruviana', ...extra });
    const r = await buscar('jabuticaba sabara', async () => [
      jab('jabuticaba'), jab('jabuticaba sabara', { n: 'jabuticaba sabará', v: 'sabará' }),
    ]);
    expect(r[0].id).toBe(1);
    expect(rotuloTambem(r[0])).toBe('variedade “sabará”');
  });
});
