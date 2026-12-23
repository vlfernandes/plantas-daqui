// /explorar/: monta os cartões aos poucos (lib/explorar.ts LOTE_EXPLORAR), a partir do molde e dos dados
// da página; põe as não vistas primeiro e marca como vista a foto que ficou ao menos 60 % na tela.
// A ordem (semente + vistos do começo) fica guardada na entrada do histórico (history.state, ao lado
// do que o roteador do Astro guarda ali): voltar de uma ficha repete a ordem e o lugar; abrir de novo
// pelo link, pelo endereço ou recarregando cria uma entrada sem ordem guardada e sorteia outra.
// Junto vai quantos cartões estavam montados, para a rolagem de antes caber na página de novo.
import { marcarVisto, vistos } from '../lib/aparelho';
import { BIOMAS } from '../lib/biomas';
import { LOTE_EXPLORAR, ordemExplorar, quantosMontar, sessaoExplorar, type CartaoExplorar } from '../lib/explorar';
import { fotoNoTamanho, srcsetFoto } from '../lib/rotulos';
import { q } from './lugar';

const CHAVE_ESTADO = 'explorar';

// Recarregar mantém o history.state da entrada; a recarga tem de sortear outra ordem. Vale só para a
// primeira montagem neste documento, e só se ela for na página que foi recarregada.
let primeiraMontagem = true;
function foiRecarga(): boolean {
  if (!primeiraMontagem) return false;
  primeiraMontagem = false;
  const nav = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined;
  return nav?.type === 'reload' && nav.name === location.href;
}

// Navegação do roteador que não é voltar/avançar (link, inclusive para a própria /explorar/, que o
// roteador refaz sem criar entrada nova): a próxima montagem sorteia outra ordem.
let navegacaoNova = false;
document.addEventListener('astro:before-swap', (e) => {
  navegacaoNova = (e as Event & { navigationType?: string }).navigationType !== 'traverse';
});

type Guardado = { semente: number; vistos: string[]; montados: number; y: number };

/** O que está guardado nesta entrada do histórico; null fora do roteador. */
function entrada(): Record<string, unknown> | null {
  const estado: unknown = history.state;
  // Só escreve numa entrada do roteador (com índice): uma entrada sem ele confundiria o roteador
  // ao recarregar. Sem roteador, cada abertura sorteia de novo.
  return estado !== null && typeof estado === 'object' && 'index' in estado ? (estado as Record<string, unknown>) : null;
}

/** `indice`: a entrada em que a lista foi aberta; ao voltar, o histórico muda antes de a página sair. */
function guardar(g: Guardado, indice: unknown) {
  const estado = entrada();
  if (!estado || estado.index !== indice) return;
  try {
    history.replaceState({ ...estado, [CHAVE_ESTADO]: g }, '');
  } catch {
    /* estado grande demais ou bloqueado: segue sem guardar */
  }
}

function sessao() {
  const estado = entrada();
  const nova = foiRecarga() || navegacaoNova;
  navegacaoNova = false;
  const guardada = estado && !nova ? estado[CHAVE_ESTADO] : undefined;
  const s = sessaoExplorar(guardada, vistos());
  const g = s.nova ? {} : (guardada as Partial<Guardado>);
  return { ...s, montados: g.montados, y: typeof g.y === 'number' ? g.y : 0, indice: estado?.index };
}

const nomeBioma = new Map(BIOMAS.map((b) => [b.slug as string, b.nome]));

function montar(molde: HTMLTemplateElement, c: CartaoExplorar, fichas: string): HTMLLIElement {
  const li = (molde.content.cloneNode(true) as DocumentFragment).querySelector('li')!;
  const e = <T extends Element = HTMLElement>(sel: string) => q<T>(li, sel);
  li.dataset.slug = c.slug;
  if (c.biomas[0]) li.dataset.bioma = c.biomas[0];
  e<HTMLAnchorElement>('a.ligacao').href = `${fichas}${c.slug}/`;
  e('[data-x-nome]').textContent = c.nome;
  e('[data-x-cientifico]').textContent = c.cientifico;
  e('[data-x-estados]').textContent = c.estados;

  const img = e<HTMLImageElement>('[data-x-foto]');
  if (c.foto) {
    img.srcset = srcsetFoto(c.foto.url) ?? '';
    img.src = fotoNoTamanho(c.foto.url, 'large');
    e('[data-x-sem-foto]').remove();
    e('[data-x-autor]').textContent = c.foto.credito;
    e('[data-x-foto-de]').textContent = ` (foto de ${c.nome})`;
    e<HTMLAnchorElement>('[data-x-credito] a').href = c.foto.origem;
  } else {
    img.remove();
    e('[data-x-credito]').remove();
  }

  const biomas = e('[data-x-biomas]');
  const bioma = biomas.firstElementChild as HTMLElement;
  biomas.replaceChildren(
    ...c.biomas.map((slug) => {
      const b = bioma.cloneNode(true) as HTMLElement;
      b.dataset.bioma = slug;
      q(b, '[data-x-texto]').textContent = nomeBioma.get(slug) ?? '';
      return b;
    }),
  );

  const selos = e('[data-x-selos]');
  const selo = selos.firstElementChild as HTMLElement;
  if (c.selos.length === 0) selos.remove();
  selos.replaceChildren(
    ...c.selos.map((s) => {
      const el = selo.cloneNode(true) as HTMLElement;
      el.title = s.completo;
      q<SVGUseElement>(el, 'use').setAttribute('href', `#${s.simbolo}`);
      q(el, '[data-x-curto]').textContent = s.curto;
      q(el, '[data-x-completo]').textContent = s.completo;
      return el;
    }),
  );
  return li;
}

function iniciar() {
  const el = document.querySelector<HTMLElement>('[data-explorar]');
  if (!el || el.dataset.pronto) return;
  const raiz: HTMLElement = el;
  raiz.dataset.pronto = '1';

  const lista = q<HTMLOListElement>(raiz, '[data-x-lista]');
  const contagem = q<HTMLElement>(raiz, '[data-x-contagem]');
  const molde = q<HTMLTemplateElement>(raiz, '[data-x-molde]');
  const itens = JSON.parse(q<HTMLElement>(raiz, '[data-x-dados]').textContent ?? '[]') as CartaoExplorar[];
  const total = itens.length;

  const { semente, vistos: vistosAntes, montados: guardados, y, indice } = sessao();
  const ordem = ordemExplorar(itens, vistosAntes, semente);
  const antes = new Set(vistosAntes);
  let montados = 0;

  const jaVistas = new Set(vistos());
  function escreverContagem() {
    const n = itens.filter((i) => jaVistas.has(i.slug)).length;
    contagem.textContent = n === 0 ? `Nenhuma vista ainda · ${total} para ver` : `${n} de ${total} já vistas`;
    contagem.hidden = false;
  }
  escreverContagem();

  // Vista: a foto ficou ao menos 60 % visível, ou ocupa ao menos 60 % da altura da tela (foto mais
  // alta que a tela nunca chega a 60 % de si mesma). Limiares finos para o callback acompanhar.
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

  // O próximo lote entra quando o último cartão chega a três telas de distância.
  const chegando = new IntersectionObserver(
    (entradas) => {
      if (entradas.some((e) => e.isIntersecting)) acrescentar(LOTE_EXPLORAR);
    },
    { rootMargin: '0px 0px 300% 0px' },
  );

  function acrescentar(n: number) {
    const novos = ordem.slice(montados, montados + n).map((c) => {
      const li = montar(molde, c, lista.dataset.ficha ?? '');
      if (antes.has(c.slug)) q<HTMLElement>(li, '[data-x-vista]').hidden = false;
      return li;
    });
    if (montados === 0) {
      // a primeira foto é a da primeira tela: sem esperar a carga preguiçosa
      const primeira = novos[0]?.querySelector<HTMLImageElement>('[data-x-foto]');
      if (primeira) {
        primeira.loading = 'eager';
        primeira.fetchPriority = 'high';
      }
    }
    lista.append(...novos);
    montados += novos.length;
    raiz.toggleAttribute('data-falta', montados < total);
    for (const li of novos) observador.observe(q(li, '.quadro'));
    chegando.disconnect();
    if (montados < total && novos.length) chegando.observe(novos[novos.length - 1]);
  }
  acrescentar(quantosMontar(guardados, total));
  // o roteador já tentou voltar ao lugar, com a lista ainda vazia; ordem nova (recarga) começa do topo
  window.scrollTo({ top: y, behavior: 'instant' });

  // Guarda o lugar quando a rolagem para, e antes de abrir uma ficha.
  const lembrar = () => guardar({ semente, vistos: vistosAntes, montados, y: Math.round(scrollY) }, indice);
  let parou = 0;
  const aoRolar = () => {
    clearTimeout(parou);
    parou = window.setTimeout(lembrar, 150);
  };
  lembrar();
  addEventListener('scroll', aoRolar, { passive: true });
  // o assento da rolagem (CSS) só liga com os cartões no lugar
  requestAnimationFrame(() => (raiz.dataset.ordenado = ''));
  document.addEventListener(
    'astro:before-swap',
    () => {
      observador.disconnect();
      chegando.disconnect();
      clearTimeout(parou);
      removeEventListener('scroll', aoRolar);
    },
    { once: true },
  );

  // A foto ganha o nome da transição só no item clicado (a ficha usa foto-<slug> na foto principal).
  lista.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a.ligacao');
    if (!a) return;
    lembrar();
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

// Já na carga do módulo e a cada navegação do roteador, logo na troca: os cartões entram na transição.
iniciar();
document.addEventListener('astro:after-swap', iniciar);
document.addEventListener('astro:page-load', iniciar);
