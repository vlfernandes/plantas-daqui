import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { corrigir, dobrar, familiaDe, frutaOuArvore, normalizar, preparar, rotaResultado, rotuloTambem, singular, trechos } from '../src/lib/busca';

const ler = <T>(caminho: string): T => JSON.parse(readFileSync(new URL(caminho, import.meta.url), 'utf-8')) as T;

describe('normalizar (igual ao Python de nativas/catalogo.py)', () => {
  const casos = ler<{ entrada: string; saida: string }[]>('./fixtures/normalizar.json');
  it('o fixture gerado pelo pytest tem casos', () => expect(casos.length).toBeGreaterThanOrEqual(30));
  it.each(casos.map((c) => [c.entrada, c.saida]))('%j → %j', (entrada, saida) => expect(normalizar(entrada)).toBe(saida));
});

describe('dobrar: a mesma chave para grafias do mesmo som', () => {
  it.each([
    ['jaboticaba', 'jabuticaba'],
    ['piqui', 'pequi'],
    ['handroantus', 'handroanthus'],
    ['mirtaceae', 'myrtaceae'],
    ['pittanga', 'pitanga'],
  ])('%s = %s', (a, b) => expect(dobrar(a)).toBe(dobrar(b)));

  it('o começo de uma palavra dobra no começo da palavra dobrada (o bloco certo a cada letra)', () => {
    for (const p of ['orchidaceae', 'handroanthus', 'chapeu', 'jacaranda', 'myrrhinium', 'pequi'])
      for (let i = 1; i <= p.length; i++) expect(dobrar(p).startsWith(dobrar(p.slice(0, i))), p.slice(0, i)).toBe(true);
  });
});

describe('singular', () => {
  it.each([
    ['pitangas', 'pitanga'],
    ['ipes', 'ipe'],
    ['flores', 'flor'],
    ['capins', 'capim'],
    ['limoes', 'limao'],
    ['coqueirais', 'coqueiral'],
  ])('%s → %s', (a, b) => expect(singular(a)).toContain(b));
  it('palavra curta ou sem s fica como está', () => {
    expect(singular('gas')).toEqual([]);
    expect(singular('caju')).toEqual([]);
  });
});

describe('frutaOuArvore', () => {
  it.each([
    ['guabiroba', 'guabirobeira'],
    ['pitanga', 'pitangueira'],
    ['caja', 'cajazeira'],
    ['pequi', 'pequizeiro'],
    ['jabuticabeira', 'jabuticaba'],
    ['pitangueira', 'pitanga'],
    ['pequizeiro', 'pequi'],
  ])('%s → %s', (a, b) => expect(frutaOuArvore(a)).toContain(b));
});

describe('corrigir', () => {
  const nomes = ['jabuticaba', 'jabuticabeira', 'jatoba', 'pitanga', 'pitomba', 'caju', 'ipe', 'cereja'];
  it.each([
    ['jabutcaba', 'jabuticaba'],
    ['jabuticbaa', 'jabuticaba'],
    ['pitamga', 'pitanga'],
    ['serejia', 'cereja'],
    ['sereja', 'cereja'],
    ['jabutcab', 'jabuticaba'],
    ['ip', null],
    ['ipa', null],
    ['televisao', null],
    ['asdfgh', null],
  ])('%s → %s', (a, b) => expect(corrigir(a, nomes)?.palavra ?? null).toBe(b));
});

describe('familiaDe', () => {
  const familias = ['Myrtaceae', 'Orchidaceae', 'Bromeliaceae', 'Arecaceae', 'Fabaceae', 'Malvaceae', 'Cactaceae'];
  it.each([
    ['myrtaceae', 'Myrtaceae'],
    ['Myrtáceas', 'Myrtaceae'],
    ['mirtaceas', 'Myrtaceae'],
    ['mirtácea', 'Myrtaceae'],
    ['família myrtaceae', 'Myrtaceae'],
    ['myrtac', 'Myrtaceae'],
    ['orquidea', 'Orchidaceae'],
    ['orquídeas', 'Orchidaceae'],
    ['orquidáceas', 'Orchidaceae'],
    ['bromélias', 'Bromeliaceae'],
    ['palmeiras', 'Arecaceae'],
    ['leguminosas', 'Fabaceae'],
    ['malva', null],
    ['myr', null],
    ['orquidea da praia', null],
    ['', null],
  ])('%s → %s', (a, b) => expect(familiaDe(preparar(a), familias)).toBe(b));
});

describe('trechos (destaque)', () => {
  const marcado = (nome: string, termo: string) => trechos(nome, preparar(termo)).map((t) => (t.m ? `[${t.t}]` : t.t)).join('');
  it.each([
    ['ipê-roxo', 'ipe', '[ipê]-roxo'],
    ['ipê-roxo', 'roxo ipe', '[ipê]-[roxo]'],
    ['cereja-do-rio-grande', 'rio', 'cereja-do-[rio]-grande'],
    ['jabuticabeira', 'jabuticaba', '[jabuticabeira]'],
    ['murici-pequeno', 'pequi', 'murici-pequeno'],
    ['Eugenia uniflora', 'euge', '[Euge]nia uniflora'],
    ['pequi', 'piqui', '[pequi]'],
    ['ibirapitanga', 'pitanga', 'ibira[pitanga]'],
    ['pitanga', 'pitangas', '[pitanga]'],
    ['pitanga', '', 'pitanga'],
  ])('%s com %s → %s', (nome, termo, saida) => expect(marcado(nome, termo)).toBe(saida));
  it('o texto não muda', () => expect(trechos('ora-pro-nóbis', preparar('nobis ora')).map((t) => t.t).join('')).toBe('ora-pro-nóbis'));
});

describe('linha do resultado', () => {
  const base = { s: 'x', c: 1 as const, p: 'cajueiro', ci: 'Anacardium occidentale', f: 'Anacardiaceae', b: 1, mesmoNome: null };
  it('curada vai para a ficha; as outras, para o catálogo', () => {
    expect(rotaResultado({ c: 1, s: 'pitangueira' })).toBe('planta/pitangueira/');
    expect(rotaResultado({ c: 0, s: 'smilax-lutescens' })).toBe('especie/smilax-lutescens/');
  });
  it('diz por que casou só quando o título não mostra', () => {
    const q = preparar('caju');
    expect(rotuloTambem({ ...base, nome: { n: 'caju', tipo: 1 } }, preparar('cajuzinho'))).toBe('também conhecida como caju');
    expect(rotuloTambem({ ...base, nome: { n: 'caju BRS 189', tipo: 3, v: 'BRS 189' } }, q)).toBe('variedade “BRS 189”');
    expect(rotuloTambem({ ...base, nome: null }, q)).toBeNull();
    expect(rotuloTambem({ ...base, nome: { n: 'chá-de-bugre', tipo: 2 } }, preparar('bugre'))).toBeNull(); // acha, mas não escreve
    expect(rotuloTambem({ ...base, p: 'cipó', nome: { n: 'pitanga', tipo: 1 }, mesmoNome: 'pitanga' }, q)).toBe('outra espécie chamada pitanga');
  });
});
