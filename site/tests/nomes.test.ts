import { describe, expect, it } from 'vitest';
import nomesJson from '../dados/nomes.json';
import { descricaoNome, fontesDoNome, nomesPorEspecie, parecidos, parentesco, porFamilia, textoForma, textoLugar, type EspecieDoNome, type NomeDividido } from '../src/lib/nomes';

const nomes = nomesJson as unknown as NomeDividido[];
const e = (cientifico: string, familia = 'Fabaceae', mais: Partial<EspecieDoNome> = {}): EspecieDoNome => ({
  id: 1, slug: 'x', cientifico, familia, biomas: [], estados: [], curada: null, formas: [], popular: null, foto: null, porte_m: null, fontes: [], principal: false, ...mais,
});

describe('nomes divididos', () => {
  it('diz o parentesco', () => {
    expect(parentesco([e('Inga a'), e('Inga b')])).toEqual({ antes: 'São todas da família do feijão e do mesmo gênero, ', genero: 'Inga', depois: '.' });
    expect(parentesco([e('Inga a'), e('Inga b'), e('Lonchocarpus c')]).antes).toContain('2 são do mesmo gênero');
    expect(parentesco([e('Inga a'), e('Pilosocereus b', 'Cactaceae')]).antes).toContain('2 famílias diferentes');
  });
  it('agrupa pela família na ordem da lista', () => {
    expect(porFamilia([e('A a', 'X'), e('B b', 'Y'), e('A c', 'X')]).map((g) => [g.familia, g.especies.length])).toEqual([['X', 2], ['Y', 1]]);
  });
  it('junta no fim as famílias de uma espécie só, menos a de quem tem o nome como principal', () => {
    const g = porFamilia([e('A a', 'X'), e('B b', 'Y'), e('C c', 'Z'), e('D d', 'W'), e('D e', 'W'), e('F f', 'V', { principal: true, curada: 'f' })]);
    expect(g.map((x) => [x.familia, x.especies.length])).toEqual([['V', 1], ['W', 2], [null, 3]]);
  });
  it('acha nomes parecidos e os nomes de uma espécie', () => {
    const n = (slug: string) => ({ slug, nome: slug, especies: [e('Ipe a')] });
    const [ipe, amarelo, inga] = [n('ipe'), n('ipe-amarelo'), n('inga')];
    expect(parecidos(ipe, [ipe, amarelo, inga])).toEqual([amarelo]);
    expect(parecidos(amarelo, [ipe, amarelo, inga])).toEqual([ipe]);
    expect(nomesPorEspecie([ipe, inga]).get(1)).toEqual([ipe, inga]);
  });
  it('escreve forma e lugar', () => {
    expect(textoForma({ formas: ['Arbusto', 'Árvore'], porte_m: 7 })).toBe('Arbusto ou árvore, até 7\u00a0m');
    expect(textoForma({ formas: ['Liana/volúvel/trepadeira'], porte_m: null })).toBe('Trepadeira');
    expect(textoLugar({ biomas: ['Caatinga'], estados: ['PE', 'BA'] })).toBe('Caatinga · BA e PE');
    expect(textoLugar({ biomas: [], estados: [] })).toBe('Onde ocorre: sem dados');
  });
  it('todo nome exportado tem 3 espécies ou mais, com fonte que não é o iNaturalist', () => {
    for (const n of nomes) {
      expect(n.especies.length).toBeGreaterThanOrEqual(3);
      for (const x of n.especies) {
        expect(x.fontes.length, `${n.nome}: ${x.cientifico}`).toBeGreaterThan(0);
        expect(x.fontes.some((f) => /inaturalist/i.test(f.titulo))).toBe(false);
      }
      expect(fontesDoNome(n.especies)[0].especies.length).toBeGreaterThan(0);
      expect(descricaoNome(n).length).toBeLessThan(230);
    }
  });
});
