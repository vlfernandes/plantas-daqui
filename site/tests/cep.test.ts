import { describe, expect, it, vi } from 'vitest';
import { buscarCep, mascararCep } from '../src/lib/cep';

const resp = (corpo: unknown, ok = true) =>
  ({ ok, status: ok ? 200 : 500, json: async () => corpo }) as unknown as Response;

describe('buscarCep', () => {
  it('aceita máscara e espaços e devolve o geocódigo numérico', async () => {
    const f = vi.fn().mockResolvedValue(resp({ cep: '80010-000', ibge: '4106902' }));
    const r = await buscarCep(' 80010-000 ', f);
    expect(r).toEqual({ ok: true, geocodigo: 4106902 });
    expect(f).toHaveBeenCalledWith('https://viacep.com.br/ws/80010000/json/');
  });
  it('7 dígitos é formato inválido, sem chamar a rede', async () => {
    const f = vi.fn();
    expect(await buscarCep('8001000', f)).toEqual({ ok: false, motivo: 'formato' });
    expect(await buscarCep('', f)).toEqual({ ok: false, motivo: 'formato' });
    expect(await buscarCep('800100000', f)).toEqual({ ok: false, motivo: 'formato' });
    expect(f).not.toHaveBeenCalled();
  });
  it('{erro:true} e {erro:"true"} são inexistente', async () => {
    expect(await buscarCep('99999999', vi.fn().mockResolvedValue(resp({ erro: true })))).toEqual({ ok: false, motivo: 'inexistente' });
    expect(await buscarCep('99999999', vi.fn().mockResolvedValue(resp({ erro: 'true' })))).toEqual({ ok: false, motivo: 'inexistente' });
  });
  it('resposta sem ibge válido é inexistente', async () => {
    expect(await buscarCep('80010000', vi.fn().mockResolvedValue(resp({ cep: 'x' })))).toEqual({ ok: false, motivo: 'inexistente' });
  });
  it('fetch rejeitado, HTTP de erro e JSON inválido são rede', async () => {
    expect(await buscarCep('80010000', vi.fn().mockRejectedValue(new TypeError('x')))).toEqual({ ok: false, motivo: 'rede' });
    expect(await buscarCep('80010000', vi.fn().mockResolvedValue(resp({}, false)))).toEqual({ ok: false, motivo: 'rede' });
    const ruim = { ok: true, status: 200, json: async () => { throw new SyntaxError('x'); } } as unknown as Response;
    expect(await buscarCep('80010000', vi.fn().mockResolvedValue(ruim))).toEqual({ ok: false, motivo: 'rede' });
  });
});

describe('mascararCep', () => {
  it('formata enquanto digita e corta em 8 dígitos', () => {
    expect(mascararCep('')).toBe('');
    expect(mascararCep('8001')).toBe('8001');
    expect(mascararCep('80010')).toBe('80010');
    expect(mascararCep('800100')).toBe('80010-0');
    expect(mascararCep('80010000')).toBe('80010-000');
    expect(mascararCep('80.010-0009')).toBe('80010-000');
    expect(mascararCep('abc')).toBe('');
  });
});
