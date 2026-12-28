// /nome/<nome>/: mostra só as espécies do estado escolhido; com a cidade lembrada nesta visita, já abre no estado dela.
import { cidadeLembrada } from '../lib/lugarLembrado';
import { marcarSaida, reporPosicao } from '../lib/voltar';
import { q } from './lugar';

function iniciar() {
  const raiz = document.querySelector<HTMLElement>('[data-nome]');
  if (!raiz || raiz.dataset.pronto) return;
  raiz.dataset.pronto = '1';
  const escolha = q<HTMLSelectElement>(raiz, '[data-n-uf]');
  const conta = q<HTMLElement>(raiz, '[data-n-conta]');
  const grupos = [...raiz.querySelectorAll<HTMLElement>('[data-n-grupo]')];
  q<HTMLElement>(raiz, '[data-n-filtro]').hidden = false;

  function filtrar() {
    let total = 0;
    for (const g of grupos) {
      let n = 0;
      for (const li of g.querySelectorAll<HTMLElement>('li')) {
        li.hidden = !!escolha.value && !li.dataset.uf!.split(' ').includes(escolha.value);
        if (!li.hidden) n += 1;
      }
      g.hidden = n === 0;
      total += n;
    }
    return total;
  }
  escolha.addEventListener('change', () => {
    history.replaceState({ ...history.state, uf: escolha.value }, '');
    const n = filtrar();
    conta.textContent = n === 1 ? '1 planta' : `${n} plantas`;
  });

  // ao voltar de uma planta, vale o estado que a pessoa tinha escolhido, mesmo "Brasil todo"
  const guardado = (history.state as { uf?: string } | null)?.uf;
  const uf = guardado ?? cidadeLembrada()?.uf;
  if (uf !== undefined && [...escolha.options].some((o) => o.value === uf)) escolha.value = uf;
  filtrar(); // o navegador também pode ter guardado a escolha ao voltar
  raiz.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a.planta');
    if (a) marcarSaida(a);
  });
  reporPosicao(raiz, 'a.planta');
}

document.addEventListener('astro:page-load', iniciar);
