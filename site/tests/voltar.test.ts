import { describe, expect, it } from 'vitest';
import { alturaDaVolta, passosAteALista, type Marca } from '../src/lib/voltar';

const marca: Marca = { de: 'https://x/onde/?m=1', para: '/planta/pitanga/', topo: 420, indice: 3 };
const texto = JSON.stringify(marca);

describe('voltar da ficha para a mesma planta na lista', () => {
  it('mesma entrada do histórico: devolve a planta e a altura', () => {
    expect(alturaDaVolta(texto, 'https://x/onde/?m=1', 3)).toEqual({ para: '/planta/pitanga/', topo: 420 });
  });
  it('visita nova à mesma lista começa do topo', () => {
    expect(alturaDaVolta(texto, 'https://x/onde/?m=1', 5)).toBeNull();
  });
  it('outra lista ou sem histórico: não mexe', () => {
    expect(alturaDaVolta(texto, 'https://x/onde/?m=2', 3)).toBeNull();
    expect(alturaDaVolta(texto, 'https://x/onde/?m=1', undefined)).toBeNull();
    expect(alturaDaVolta(JSON.stringify({ de: marca.de, para: marca.para }), marca.de, undefined)).toBeNull();
  });
  it('a âncora some quando a lista reescreve o endereço: ainda é a mesma lista', () => {
    const com = JSON.stringify({ ...marca, de: `${marca.de}#arvores` });
    expect(alturaDaVolta(com, marca.de, 3)).toEqual({ para: '/planta/pitanga/', topo: 420 });
  });
  it('volta de uma vez todas as entradas abertas dentro da ficha', () => {
    expect(passosAteALista(marca, 4)).toBe(-1);
    expect(passosAteALista(marca, 6)).toBe(-3);
    expect(passosAteALista(marca, 3)).toBeNull();
    expect(passosAteALista({ de: marca.de }, 4)).toBeNull();
  });
  it('marca vazia ou estragada: não mexe', () => {
    for (const t of [null, '', '{', 'null', '{"de":1}']) expect(alturaDaVolta(t, marca.de, 3)).toBeNull();
  });
});
