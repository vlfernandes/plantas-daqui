import { describe, expect, it } from 'vitest';
import { criarAparelho, type Armazenamento } from '../src/lib/aparelho';

function memoria(): Armazenamento & { dados: Map<string, string> } {
  const dados = new Map<string, string>();
  return {
    dados,
    getItem: (k) => dados.get(k) ?? null,
    setItem: (k, v) => void dados.set(k, v),
  };
}
const quebrado: Armazenamento = {
  getItem: () => { throw new Error('bloqueado'); },
  setItem: () => { throw new Error('cota'); },
};

describe('aparelho', () => {
  it('alterna favoritos, devolvendo o novo estado, e persiste com chave namespaced', () => {
    const s = memoria();
    const a = criarAparelho(s);
    expect(a.favoritos()).toEqual([]);
    expect(a.alternarFavorito('ipe')).toBe(true);
    expect(a.alternarFavorito('pitanga')).toBe(true);
    expect(a.favoritos()).toEqual(['ipe', 'pitanga']);
    expect(JSON.parse(s.dados.get('plantasdaqui:favoritos')!)).toEqual(['ipe', 'pitanga']);
    expect(a.alternarFavorito('ipe')).toBe(false);
    expect(criarAparelho(s).favoritos()).toEqual(['pitanga']);
  });
  it('marcarVisto é idempotente', () => {
    const s = memoria();
    const a = criarAparelho(s);
    a.marcarVisto('ipe');
    a.marcarVisto('ipe');
    expect(a.vistos()).toEqual(['ipe']);
    expect(JSON.parse(s.dados.get('plantasdaqui:vistos')!)).toEqual(['ipe']);
  });
  it('localStorage que lança erro: funciona em memória na sessão', () => {
    const a = criarAparelho(quebrado);
    expect(a.favoritos()).toEqual([]);
    expect(a.alternarFavorito('ipe')).toBe(true);
    expect(a.favoritos()).toEqual(['ipe']);
    a.marcarVisto('x');
    expect(a.vistos()).toEqual(['x']);
    expect(a.alternarFavorito('ipe')).toBe(false);
    expect(a.favoritos()).toEqual([]);
  });
  it('sem armazenamento algum também funciona', () => {
    const a = criarAparelho(undefined);
    expect(a.alternarFavorito('ipe')).toBe(true);
    expect(a.favoritos()).toEqual(['ipe']);
  });
  it('JSON corrompido ou de tipo errado conta como vazio', () => {
    const s = memoria();
    s.dados.set('plantasdaqui:favoritos', '{nao e json');
    s.dados.set('plantasdaqui:vistos', '{"a":1}');
    const a = criarAparelho(s);
    expect(a.favoritos()).toEqual([]);
    expect(a.vistos()).toEqual([]);
    expect(a.alternarFavorito('ipe')).toBe(true);
    expect(a.favoritos()).toEqual(['ipe']);
  });
  it('exports de módulo usam o armazenamento padrão sem quebrar', async () => {
    const m = await import('../src/lib/aparelho');
    expect(Array.isArray(m.favoritos())).toBe(true);
    expect(typeof m.alternarFavorito).toBe('function');
  });
  it('lembra o bioma do último lugar como texto puro (lido pelo script do <head>)', () => {
    const s = memoria();
    const a = criarAparelho(s);
    expect(a.biomaLembrado()).toBeNull();
    a.lembrarBioma('mata-atlantica');
    expect(s.dados.get('plantasdaqui:bioma')).toBe('mata-atlantica');
    expect(criarAparelho(s).biomaLembrado()).toBe('mata-atlantica');
  });
  it('lembrar o bioma sem armazenamento não quebra', () => {
    const a = criarAparelho(quebrado);
    expect(() => a.lembrarBioma('pampa')).not.toThrow();
    expect(a.biomaLembrado()).toBeNull();
  });
});
