import { describe, expect, it, vi } from 'vitest';
import { criarCarregador } from '../src/lib/dados';

const resposta = (corpo: unknown, ok = true) => ({ ok, status: ok ? 200 : 500, json: async () => corpo }) as Response;

describe('criarCarregador', () => {
  it('baixa uma vez por caminho e reaproveita', async () => {
    const f = vi.fn(async () => resposta([1, 2]));
    const carregar = criarCarregador('/base/', f as unknown as typeof fetch);
    expect(await carregar('dados/x.json')).toEqual([1, 2]);
    expect(await carregar('dados/x.json')).toEqual([1, 2]);
    expect(f).toHaveBeenCalledTimes(1);
    expect(f).toHaveBeenCalledWith('/base/dados/x.json');
  });
  it('depois de uma falha, tenta de novo na próxima chamada', async () => {
    let n = 0;
    const f = vi.fn(async () => (++n === 1 ? resposta(null, false) : resposta({ ok: 1 })));
    const carregar = criarCarregador('/', f as unknown as typeof fetch);
    await expect(carregar('dados/y.json')).rejects.toThrow('HTTP 500');
    expect(await carregar('dados/y.json')).toEqual({ ok: 1 });
    expect(f).toHaveBeenCalledTimes(2);
  });
});
