import { describe, expect, it } from 'vitest';
import mudas from '../dados/mudas.json';
import { dataCurta, linhasPrograma, porEstado, rotuloAcao, type ProgramaMudas } from '../src/lib/mudas';

const p = (uf: string, municipio: string | null): ProgramaMudas => ({
  nome: 'Viveiro', orgao: 'Prefeitura', uf, municipio, acao: ['doa'], quem: null, limite: 'Até 2', como: null,
  documentos: null, onde: null, aviso: null, url: 'https://x', conferido_em: '2026-12-23',
});

describe('mudas', () => {
  it('junta as ações em português', () => {
    expect(rotuloAcao(['doa'])).toBe('Doa');
    expect(rotuloAcao(['doa', 'vende'])).toBe('Doa e vende');
    expect(rotuloAcao(['doa', 'vende', 'troca'])).toBe('Doa, vende e troca');
  });
  it('diz "Não informado" para o que a página não traz', () => {
    const l = linhasPrograma(p('SP', null));
    expect(l.find((x) => x.rotulo === 'Quanto')).toEqual({ rotulo: 'Quanto', texto: 'Até 2', falta: false });
    expect(l.filter((x) => x.falta).every((x) => x.texto === 'Não informado')).toBe(true);
  });
  it('de quem só vende, mostra só o que a página traz', () =>
    expect(linhasPrograma({ ...p('SP', null), acao: ['vende'] }).map((l) => l.rotulo)).toEqual(['Quanto']));
  it('separa por estado e lista os que faltam', () => {
    const { estados, sem } = porEstado([p('SP', null), p('ES', 'Vitória'), p('SP', 'Itu')]);
    expect(estados.map((e) => [e.nome, e.ancora, e.programas.length])).toEqual([['Espírito Santo', 'es', 1], ['São Paulo', 'sp', 2]]);
    expect(sem).toHaveLength(25);
  });
  it('mostra a data como no Brasil', () => expect(dataCurta('2026-12-23')).toBe('23/12/2026'));
  it('todo programa publicado cai em um estado', () => {
    const todos = mudas as ProgramaMudas[];
    expect(porEstado(todos).estados.flatMap((e) => e.programas)).toHaveLength(todos.length);
  });
});
