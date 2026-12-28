// /mudas/: com a cidade escolhida nesta visita, diz logo se há programa nela e no estado.
import { cidadeLembrada } from '../lib/lugarLembrado';
import { respostaDaCidade } from '../lib/mudas';
import { q } from './lugar';

function iniciar() {
  const raiz = document.querySelector<HTMLElement>('[data-mudas]');
  const cidade = cidadeLembrada();
  if (!raiz || raiz.dataset.pronto || !cidade) return;
  raiz.dataset.pronto = '1';
  const porUf = JSON.parse(raiz.dataset.cidades ?? '{}') as Record<string, (string | null)[]>;
  const r = respostaDaCidade(cidade, porUf);
  q<HTMLElement>(raiz, '[data-m-texto]').textContent = r.texto;
  const link = q<HTMLAnchorElement>(raiz, '[data-m-link]');
  link.hidden = !r.link;
  if (r.link) {
    link.textContent = r.link;
    link.href = `#${cidade.uf.toLowerCase()}`;
  }
  q<HTMLElement>(raiz, '[data-m-cidade]').hidden = false;
}
document.addEventListener('astro:page-load', iniciar);
