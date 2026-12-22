// /explorar/: põe as não vistas primeiro (ordem fixa durante a sessão) e marca como vista a foto
// que ficou ao menos 60 % na tela. A ordem da sessão guarda a semente e os vistos do começo dela:
// assim, voltar de uma ficha não embaralha a sequência nem tira a pessoa do lugar.
import { marcarVisto, vistos } from '../lib/aparelho';
import { novaSemente, ordemExplorar } from '../lib/explorar';
import { q } from './lugar';

const CHAVE_SESSAO = 'plantasdaqui:explorar';
type Sessao = { semente: number; vistos: string[] };

let sessaoMemoria: Sessao | null = null;

function sessao(): Sessao {
  try {
    const bruto = sessionStorage.getItem(CHAVE_SESSAO);
    if (bruto) {
      const s = JSON.parse(bruto) as Partial<Sessao>;
      if (typeof s.semente === 'number' && Array.isArray(s.vistos)) return { semente: s.semente, vistos: s.vistos };
    }
    const nova = { semente: novaSemente(), vistos: vistos() };
    sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify(nova));
    return nova;
  } catch {
    return (sessaoMemoria ??= { semente: novaSemente(), vistos: vistos() });
  }
}

function iniciar() {
  const el = document.querySelector<HTMLElement>('[data-explorar]');
  if (!el || el.dataset.pronto) return;
  const raiz: HTMLElement = el;
  raiz.dataset.pronto = '1';

  const lista = q<HTMLOListElement>(raiz, '[data-x-lista]');
  const contagem = q<HTMLElement>(raiz, '[data-x-contagem]');
  const itens = [...lista.querySelectorAll<HTMLLIElement>('li[data-slug]')].map((li) => ({ slug: li.dataset.slug!, li }));
  const total = itens.length;

  const { semente, vistos: vistosAntes } = sessao();
  const ordem = ordemExplorar(itens, vistosAntes, semente);
  lista.append(...ordem.map((i) => i.li));
  // a primeira foto da nova ordem é a da primeira tela: sem esperar a carga preguiçosa
  const primeira = ordem[0]?.li.querySelector<HTMLImageElement>('[data-x-foto]');
  if (primeira) {
    primeira.loading = 'eager';
    primeira.fetchPriority = 'high';
  }
  const antes = new Set(vistosAntes);
  for (const { slug, li } of itens) if (antes.has(slug)) q<HTMLElement>(li, '[data-x-vista]').hidden = false;
  // o assento da rolagem (CSS) só liga com a lista já na ordem final
  requestAnimationFrame(() => (raiz.dataset.ordenado = ''));

  const jaVistas = new Set(vistos());
  function escreverContagem() {
    const n = itens.filter((i) => jaVistas.has(i.slug)).length;
    contagem.textContent = n === 0 ? `Nenhuma vista ainda · ${total} para ver` : `${n} de ${total} já vistas neste aparelho`;
    contagem.hidden = false;
  }
  escreverContagem();

  // Vista: a foto ficou ao menos 60 % visível, ou ocupa ao menos 60 % da altura da tela (foto mais
  // alta que a tela nunca chega a 60 % de si mesma). Limiares finos para o callback acompanhar.
  if ('IntersectionObserver' in window) {
    const limiares = Array.from({ length: 21 }, (_, i) => i / 20);
    const observador = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (!e.isIntersecting) continue;
          const alturaTela = e.rootBounds?.height ?? window.innerHeight;
          if (e.intersectionRatio < 0.6 && e.intersectionRect.height < 0.6 * alturaTela) continue;
          const slug = (e.target.closest('li[data-slug]') as HTMLElement | null)?.dataset.slug;
          if (!slug) continue;
          observador.unobserve(e.target);
          if (jaVistas.has(slug)) continue;
          marcarVisto(slug);
          jaVistas.add(slug);
          escreverContagem();
        }
      },
      { threshold: limiares },
    );
    for (const { li } of itens) observador.observe(q(li, '.quadro'));
    document.addEventListener('astro:before-swap', () => observador.disconnect(), { once: true });
  }

  // A foto ganha o nome da transição só no item clicado (a ficha usa foto-<slug> na foto principal).
  lista.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a.ligacao');
    if (!a) return;
    for (const img of lista.querySelectorAll<HTMLImageElement>('img[style]')) img.style.viewTransitionName = '';
    const li = a.closest<HTMLElement>('li[data-slug]');
    const img = a.querySelector<HTMLImageElement>('[data-x-foto]');
    if (img && li) img.style.viewTransitionName = `foto-${li.dataset.slug}`;
  });
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted || !raiz.isConnected) return;
    for (const img of lista.querySelectorAll<HTMLImageElement>('img[style]')) img.style.viewTransitionName = '';
  });
}

// Já na carga do módulo (antes das fotos preguiçosas começarem), e a cada navegação do roteador.
iniciar();
document.addEventListener('astro:page-load', iniciar);
