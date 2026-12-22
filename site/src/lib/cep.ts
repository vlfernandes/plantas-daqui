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

/** Máscara 00000-000 enquanto a pessoa digita; ignora o que não for dígito. */
export function mascararCep(texto: string): string {
  const d = texto.replace(/\D/g, '').slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}
