/**
 * A cidade mostrada por último, só nesta visita e só no aparelho (sessionStorage): quem volta ao início
 * reencontra o mapa onde deixou. Vai o município inteiro, para o mapa abrir pronto, sem baixar a lista.
 */
import type { Municipio } from './tipos';

type Guarda = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const CHAVE = 'plantasdaqui:cidade';

function daVisita(): Guarda | undefined {
  try {
    return globalThis.sessionStorage;
  } catch {
    return undefined;
  }
}

const valido = (m: Partial<Municipio> | null): m is Municipio =>
  !!m &&
  typeof m.g === 'number' &&
  typeof m.n === 'string' &&
  typeof m.uf === 'string' &&
  Number.isFinite(m.lat) &&
  Number.isFinite(m.lon) &&
  Array.isArray(m.b) &&
  m.b.length > 0;

export function lembrarCidade(m: Municipio, guarda = daVisita()): void {
  try {
    guarda?.setItem(CHAVE, JSON.stringify(m));
  } catch {
    /* sem armazenamento: o início abre do começo */
  }
}

export function cidadeLembrada(guarda = daVisita()): Municipio | null {
  try {
    const m = JSON.parse(guarda?.getItem(CHAVE) ?? 'null') as Partial<Municipio> | null;
    return valido(m) ? m : null;
  } catch {
    return null;
  }
}

export function esquecerCidade(guarda = daVisita()): void {
  try {
    guarda?.removeItem(CHAVE);
  } catch {
    /* nada guardado */
  }
}
