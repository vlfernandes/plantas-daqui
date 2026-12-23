import { describe, expect, it } from 'vitest';
import { creditoFoto, fotoNoTamanho, fotoPequena, srcsetFoto, textoLuz, textoPorte, textoVerPlantas } from '../src/lib/rotulos';

describe('rótulos da linha de planta', () => {
  it('porte em metros, com vírgula; null vira "sem dados"', () => {
    expect(textoPorte(6)).toBe('até 6 m');
    expect(textoPorte(0.5)).toBe('até 0,5 m');
    expect(textoPorte(null)).toBe('porte: sem dados');
  });
  it('luz por extenso; null vira "sem dados"', () => {
    expect(textoLuz(['sol_pleno'])).toBe('sol pleno');
    expect(textoLuz(['sol_pleno', 'meia_sombra'])).toBe('sol pleno ou meia-sombra');
    expect(textoLuz(null)).toBe('luz: sem dados');
    expect(textoLuz([])).toBe('luz: sem dados');
  });
  it('crédito curto: nome de quem fotografou e licença', () => {
    const f = (autor: string, licenca: 'cc0' | 'cc-by' | 'cc-by-sa') => ({ url: '', origem: '', autor, licenca });
    expect(creditoFoto(f('(c) Marcos Severgnini, some rights reserved (CC BY), uploaded by Marcos Severgnini', 'cc-by'))).toBe(
      'Foto: Marcos Severgnini · CC BY',
    );
    expect(creditoFoto(f('Fulano de Tal, no rights reserved', 'cc0'))).toBe('Foto: Fulano de Tal · CC0');
    expect(creditoFoto(f('Sicrana', 'cc-by-sa'))).toBe('Foto: Sicrana · CC BY-SA');
    expect(creditoFoto(f('', 'cc-by'))).toBe('Foto: autoria no iNaturalist · CC BY');
    // CC0 do iNaturalist: sem nome antes; usa quem enviou, se houver
    expect(creditoFoto(f('no rights reserved, uploaded by Jake Rehage', 'cc0'))).toBe('Foto: Jake Rehage · CC0');
    expect(creditoFoto(f('no rights reserved', 'cc0'))).toBe('Foto: autoria no iNaturalist · CC0');
  });
  it('foto pequena do iNaturalist', () => {
    expect(fotoPequena('https://x/photos/1/medium.jpg')).toBe('https://x/photos/1/small.jpg');
    expect(fotoPequena('https://x/photos/1/medium.JPEG')).toBe('https://x/photos/1/small.JPEG');
    expect(fotoPequena('https://x/outra.png')).toBe('https://x/outra.png');
  });
});

describe('tamanhos das fotos do iNaturalist', () => {
  it('troca medium pelo tamanho pedido', () => {
    expect(fotoNoTamanho('https://x/photos/1/medium.jpg', 'large')).toBe('https://x/photos/1/large.jpg');
    expect(fotoNoTamanho('https://x/photos/1/medium.png', 'original')).toBe('https://x/photos/1/original.png');
    expect(fotoNoTamanho('https://x/outra.jpg', 'large')).toBe('https://x/outra.jpg');
  });
  it('srcset declara o lado menor de cada tamanho (nunca amplia além da fonte)', () => {
    expect(srcsetFoto('https://x/photos/1/medium.jpg')).toBe(
      'https://x/photos/1/medium.jpg 375w, https://x/photos/1/large.jpg 768w, https://x/photos/1/original.jpg 1536w',
    );
    expect(srcsetFoto('https://x/outra.jpg')).toBeUndefined();
  });
});

describe('textoVerPlantas', () => {
  it('diz quantas são; sem nenhuma, leva à região', () => {
    expect(textoVerPlantas(215)).toBe('Ver as 215 plantas');
    expect(textoVerPlantas(1)).toBe('Ver a planta');
    expect(textoVerPlantas(0)).toBe('Ver a região');
  });
});
