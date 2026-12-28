import { describe, expect, it } from 'vitest';
import { atalhoDaBusca } from '../src/lib/atalhosBusca';
import { escreverLista, lerLista } from '../src/lib/listaCompartilhada';
import { respostaDaCidade } from '../src/lib/mudas';

const curitiba = { g: 4106902, n: 'Curitiba' };

describe('atalhos da busca', () => {
  it('mudas e calçada levam às páginas', () => {
    for (const t of ['mudas', 'muda de graça', 'Viveiro']) expect(atalhoDaBusca(t, null)?.caminho).toBe('mudas/');
    expect(atalhoDaBusca('árvore de calçada', null)?.caminho).toBe('arvore-na-calcada/');
  });
  it('tipo de planta e vaso levam à lista da cidade, já filtrada', () => {
    expect(atalhoDaBusca('trepadeira para cerca', curitiba)).toEqual({ texto: 'Ver as trepadeiras de Curitiba', caminho: 'onde/?m=4106902&f=tipo-trepadeira' });
    expect(atalhoDaBusca('flor para vaso', curitiba)?.caminho).toBe('onde/?m=4106902&f=vaso');
    expect(atalhoDaBusca('trepadeiras', null)?.caminho).toBe('');
  });
  it('nome de planta não ganha atalho', () => {
    for (const t of ['', 'pitanga', 'erva mate', 'cipó-de-são-joão', 'cipó são joão', 'umbu', 'favela-de-cachorro']) expect(atalhoDaBusca(t, curitiba)).toBeNull();
  });
});

describe('lista para mandar', () => {
  it('vai e volta, sem repetir e sem aceitar o que não é slug', () => {
    expect(lerLista(escreverLista(['pitangueira', 'cambuci']))).toEqual(['pitangueira', 'cambuci']);
    expect(lerLista('?l=a,a,<b>,../x,c-d')).toEqual(['a', 'c-d']);
    expect(lerLista('')).toEqual([]);
  });
});

describe('mudas na cidade da pessoa', () => {
  const porUf = { SP: ['Americana', 'Limeira', null] };
  it('diz se tem, se só há no estado ou se não há', () => {
    expect(respostaDaCidade({ n: 'Limeira', uf: 'SP' }, porUf).texto).toBe('Achamos muda em Limeira.');
    expect(respostaDaCidade({ n: 'Campinas', uf: 'SP' }, porUf).texto).toBe('Ainda não achamos programa em Campinas. No estado há 3 programas.');
    expect(respostaDaCidade({ n: 'Natal', uf: 'RN' }, porUf).link).toBeNull();
  });
});
