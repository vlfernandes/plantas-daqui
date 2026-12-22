export type ResultadoCep =
  | { ok: true; geocodigo: number }
  | { ok: false; motivo: 'formato' | 'inexistente' | 'rede' };

/** Consulta o ViaCEP e devolve o geocódigo IBGE do município. `fetchFn` é injetável (testes). */
export async function buscarCep(cep: string, fetchFn: typeof fetch = (...a) => fetch(...a)): Promise<ResultadoCep> {
  const digitos = cep.replace(/\D/g, '');
  if (digitos.length !== 8) return { ok: false, motivo: 'formato' };
  let corpo: { erro?: unknown; ibge?: unknown };
  try {
    const r = await fetchFn(`https://viacep.com.br/ws/${digitos}/json/`);
    if (!r.ok) return { ok: false, motivo: 'rede' };
    corpo = await r.json();
  } catch {
    return { ok: false, motivo: 'rede' };
  }
  if (!corpo || corpo.erro === true || corpo.erro === 'true') return { ok: false, motivo: 'inexistente' };
  const g = Number(corpo.ibge);
  if (!Number.isInteger(g) || g <= 0) return { ok: false, motivo: 'inexistente' };
  return { ok: true, geocodigo: g };
}
