import { describe, expect, it } from 'vitest';
import { url } from '../src/lib/rotas';

describe('url', () => {
  it('mantém o caminho com base /', () => {
    expect(url('/planta/pitangueira/', '/')).toBe('/planta/pitangueira/');
  });
  it('prefixa a base configurada', () => {
    expect(url('/planta/pitangueira/', '/plantas-daqui/')).toBe('/plantas-daqui/planta/pitangueira/');
  });
  it('aceita caminho sem barra inicial', () => {
    expect(url('busca', '/')).toBe('/busca');
    expect(url('busca', '/plantas-daqui/')).toBe('/plantas-daqui/busca');
  });
  it('aceita base sem barra final', () => {
    expect(url('/busca', '/plantas-daqui')).toBe('/plantas-daqui/busca');
  });
});
