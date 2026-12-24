import { describe, expect, it } from 'vitest';
import { achar, avisoPets, daquiPrimeiro, PAPEIS, textoTroca } from '../src/lib/trocas';

const t = (nome: string, outros: string[] = [], cientifico = 'X y') => ({ nome, outros_nomes: outros, cientifico });

describe('Troque esta por uma nativa', () => {
  it('acha por nome, outro nome ou científico, sem ligar para acento e hífen', () => {
    const lista = [t('ficus-benjamina', ['figueira-chorona'], 'Ficus benjamina'), t('buxinho', ['buxo'], 'Buxus sempervirens')];
    const nomes = (q: string) => achar(lista, q).map((x) => x.nome);
    expect(nomes('')).toEqual(['ficus-benjamina', 'buxinho']);
    expect(nomes('Ficus Benj')).toEqual(['ficus-benjamina']);
    expect(nomes('fícus')).toEqual(['ficus-benjamina']);
    expect(nomes('chorona')).toEqual(['ficus-benjamina']);
    expect(nomes('sempervirens')).toEqual(['buxinho']);
    expect(nomes('xyz')).toEqual([]);
  });
  it('com a cidade lembrada, as do estado vêm primeiro, na mesma ordem', () => {
    const n = [{ s: 'a', uf: ['BA'] }, { s: 'b', uf: ['SP', 'BA'] }, { s: 'c', uf: ['SP'] }];
    expect(daquiPrimeiro(n, (x) => x.uf.includes('SP')).map((x) => x.s)).toEqual(['b', 'c', 'a']);
  });
  it('diz se a troca vem de uma fonte ou do mesmo uso', () => {
    expect(textoTroca('fonte')).toBe('troca indicada pela fonte');
    expect(textoTroca('papel')).toBe('mesmo uso');
  });
  it('avisa sempre da nativa tóxica; nas trocas por toxicidade, diz o que se sabe de cada uma', () => {
    expect(avisoPets('toxica', false)).toBe('tóxica para pets');
    expect(avisoPets('toxica', true)).toBe('tóxica para pets');
    expect(avisoPets('sem_relatos', false)).toBeNull();
    expect(avisoPets('sem_relatos', true)).toBe('sem relatos de toxicidade para pets nas fontes consultadas');
    expect(avisoPets(null, false)).toBeNull();
    expect(avisoPets(null, true)).toBe('sem dados sobre pets');
  });
  it('todo papel tem nome', () => {
    for (const v of Object.values(PAPEIS)) expect(v.length).toBeGreaterThan(3);
  });
});
