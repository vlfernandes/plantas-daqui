import { describe, expect, it } from 'vitest';
import { enderecoVisita } from '../src/lib/visita';

const BASE = 'https://exemplo.goatcounter.com/count';

describe('contador de visitas', () => {
  it('manda só o caminho da página, nunca o que a pessoa buscou ou onde mora', () => {
    const u = new URL(enderecoVisita(BASE, new URL('https://plantasdaqui.com.br/busca/?q=ing%C3%A1&m=3538709#x'), '')!);
    expect(u.searchParams.get('p')).toBe('/busca/');
    expect(u.href).not.toMatch(/3538709|ing/);
  });
  it('de onde veio: só o site, e nada quando veio do próprio', () => {
    const de = (r: string) => new URL(enderecoVisita(BASE, new URL('https://plantasdaqui.com.br/'), r)!).searchParams.get('r');
    expect(de('https://www.instagram.com/p/abc?u=fulano')).toBe('https://www.instagram.com');
    expect(de('https://plantasdaqui.com.br/busca/?q=x')).toBeNull();
    expect(de('')).toBeNull();
  });
  it('desligado sem endereço do contador', () => {
    expect(enderecoVisita(undefined, new URL('https://plantasdaqui.com.br/'), '')).toBeNull();
    expect(enderecoVisita('', new URL('https://plantasdaqui.com.br/'), '')).toBeNull();
  });
  it('não conta testes no computador', () => {
    expect(enderecoVisita(BASE, new URL('http://localhost:4321/'), '')).toBeNull();
  });
});
