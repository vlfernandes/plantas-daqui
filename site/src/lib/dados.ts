// Arquivos JSON do próprio site, baixados sob demanda e guardados entre navegações.
import { url } from './rotas';

/** Um carregador com cache por caminho; uma falha não fica no cache (a próxima chamada tenta de novo). */
export function criarCarregador(base: string = import.meta.env.BASE_URL, fetchFn: typeof fetch = (...a) => fetch(...a)) {
  const cache = new Map<string, Promise<unknown>>();
  return function carregar<T>(caminho: string): Promise<T> {
    let p = cache.get(caminho);
    if (!p) {
      p = fetchFn(url(caminho, base)).then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      });
      p.catch(() => cache.delete(caminho));
      cache.set(caminho, p);
    }
    return p as Promise<T>;
  };
}

export const carregarJson = criarCarregador();
