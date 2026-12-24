// /explorar/: monta os cartões aos poucos (lib/explorar.ts LOTE_EXPLORAR), a partir do molde e dos dados
// da página; põe as não vistas primeiro e marca como vista a foto que ficou ao menos 60 % na tela.
// A ordem (semente + vistos do começo) fica guardada na entrada do histórico (history.state, ao lado
// do que o roteador do Astro guarda ali): voltar de uma ficha repete a ordem e o lugar; abrir de novo
// pelo link, pelo endereço ou recarregando cria uma entrada sem ordem guardada e sorteia outra.
// As outras fotos de uma planta só entram na página com o cartão na tela, e só são baixadas quando a pessoa
// para nele ou mexe nele (lamina/carregar); o cartão que sai da tela volta a ter uma foto só.
// Junto vai quantos cartões estavam montados, para a rolagem de antes caber na página de novo.
import { marcarVisto, vistos } from '../lib/aparelho';
import { BIOMAS } from '../lib/biomas';
import { abrirSelos, LOTE_EXPLORAR, ordemExplorar, quantosMontar, sessaoExplorar, type CartaoExplorar } from '../lib/explorar';
import { abrirFoto, indiceVisivel, passar, textoContador, vizinhas } from '../lib/galeria';
import { usarFotoNossa } from '../lib/fotoNossa';
import { fotoNoTamanho, soCientifico } from '../lib/rotulos';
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

/** `foto`: [slug, índice] do cartão da tela, se a pessoa passou da primeira foto. */
type Guardado = { semente: number; vistos: string[]; montados: number; y: number; foto?: [string, number] };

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
  return { ...s, montados: g.montados, y: typeof g.y === 'number' ? g.y : 0, foto: g.foto, indice: estado?.index };
}

const nomeBioma = new Map(BIOMAS.map((b) => [b.slug as string, b.nome]));

/** Contador e crédito da foto que está à vista no cartão. */
function legendar(li: HTMLElement, c: CartaoExplorar, i: number) {
  const { credito, origem } = abrirFoto(c.fotos[i]);
  q(li, '[data-x-autor]').textContent = credito;
  q<HTMLAnchorElement>(li, '[data-x-credito] a').href = origem;
  const conta = li.querySelector('[data-x-conta]');
  if (conta) conta.textContent = textoContador(i, c.fotos.length);
  for (const b of li.querySelectorAll<HTMLElement>('[data-x-passo]')) {
    b.setAttribute('aria-disabled', String(passar(i, Number(b.dataset.xPasso), c.fotos.length) === i));
  }
}

function montar(molde: HTMLTemplateElement, c: CartaoExplorar, fichas: string): HTMLLIElement {
  const li = (molde.content.cloneNode(true) as DocumentFragment).querySelector('li')!;
  const e = <T extends Element = HTMLElement>(sel: string) => q<T>(li, sel);
  li.dataset.slug = c.slug;
  if (c.biomas[0]) li.dataset.bioma = c.biomas[0];
  e<HTMLAnchorElement>('a.ligacao').href = `${fichas}${c.slug}/`;
  e('[data-x-nome]').textContent = c.nome;
  e('[data-x-cientifico]').textContent = soCientifico(c.nome, c.cientifico) ? '' : c.cientifico;
  e('[data-x-estados]').textContent = c.estados;

  const img = e<HTMLImageElement>('[data-x-foto]');
  if (c.fotos.length) {
    const { url } = abrirFoto(c.fotos[0]);
    usarFotoNossa(img, url, 'grande', fotoNoTamanho(url, 'large'));
    e('[data-x-sem-foto]').remove();
    e('[data-x-foto-de]').textContent = ` (foto de ${c.nome})`;
    legendar(li, c, 0);
  } else {
    img.remove();
    e('[data-x-credito]').remove();
  }
  if (c.fotos.length < 2) e('[data-x-conta]').remove();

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

  const { ameaca, selos: lista } = abrirSelos(c.selos);
  const faixa = e('[data-x-ameaca]');
  if (ameaca) q(faixa, '[data-x-completo]').textContent = ameaca.completo;
  else faixa.remove();

  const selos = e('[data-x-selos]');
  const selo = selos.firstElementChild as HTMLElement;
  if (lista.length === 0) selos.remove();
  selos.replaceChildren(
    ...lista.map((s) => {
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

  const { semente, vistos: vistosAntes, montados: guardados, y, foto: fotoGuardada, indice } = sessao();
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

  /* ----- as fotos de cada planta, de lado ----- */
  const porSlug = new Map(itens.map((c) => [c.slug, c]));
  const setas = q<HTMLTemplateElement>(raiz, '[data-x-setas]');
  const comMouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const poupar = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
  type Aberto = { c: CartaoExplorar; trilho: HTMLElement; indice: number; alvo: number; espera: number };
  /** Só os cartões na tela, mais os que ficaram fora da primeira foto. */
  const abertos = new Map<HTMLElement, Aberto>();
  let naTela: HTMLElement | undefined;

  /** Abre lugar para as outras fotos, vazio: sem isso não há para onde deslizar. */
  function abrir(li: HTMLElement): Aberto | undefined {
    const ja = abertos.get(li);
    const c = porSlug.get(li.dataset.slug ?? '');
    if (ja || !c || c.fotos.length < 2) return ja;
    const a: Aberto = { c, trilho: q(li, '.quadro'), indice: 0, alvo: 0, espera: 0 };
    a.trilho.append(...c.fotos.slice(1).map(() => document.createElement('span')));
    if (comMouse) {
      q(li, 'a.ligacao').after(setas.content.cloneNode(true));
      legendar(li, c, 0);
    }
    abertos.set(li, a);
    return a;
  }

  function fechar(li: HTMLElement) {
    const a = abertos.get(li);
    if (!a) return;
    clearTimeout(a.espera);
    // fora da primeira foto, ou com o foco numa seta: fica como está
    if (a.indice > 0 || a.trilho.scrollLeft > 0 || li.contains(document.activeElement)) return;
    a.trilho.replaceChildren(a.trilho.children[0]);
    for (const b of li.querySelectorAll('[data-x-passo]')) b.remove();
    abertos.delete(li);
  }

  /** Troca os lugares vazios em volta de `i` pelas fotos. */
  function carregar(a: Aberto, i: number) {
    for (const v of vizinhas(i, a.c.fotos.length)) {
      const lugar = a.trilho.children[v];
      if (!lugar || lugar instanceof HTMLImageElement) continue;
      const img = new Image();
      img.alt = '';
      img.decoding = 'async';
      if (v !== i) img.fetchPriority = 'low';
      img.src = fotoNoTamanho(abrirFoto(a.c.fotos[v]).url, 'large');
      lugar.replaceWith(img);
    }
  }

  function irPara(a: Aberto, i: number, comportamento?: ScrollBehavior) {
    a.alvo = i;
    carregar(a, i);
    const suave = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    a.trilho.scrollTo({ left: i * a.trilho.clientWidth, behavior: comportamento ?? (suave ? 'smooth' : 'instant') });
  }

  function aoPassar(li: HTMLElement, a: Aberto) {
    const i = indiceVisivel(a.trilho.scrollLeft, a.trilho.clientWidth, a.c.fotos.length);
    if (i === a.indice) return;
    a.indice = i;
    carregar(a, i);
    legendar(li, a.c, i);
  }

  const cartaoDe = (e: Event) => (e.target as Element).closest<HTMLElement>('li[data-slug]');

  const focos = new IntersectionObserver(
    (entradas) => {
      for (const e of entradas) {
        const li = e.target.closest<HTMLElement>('li[data-slug]');
        if (!li) continue;
        if (!e.isIntersecting) {
          fechar(li);
        } else if (e.intersectionRatio >= 0.5) {
          naTela = li;
          const a = abrir(li);
          if (!a || poupar) continue;
          clearTimeout(a.espera);
          a.espera = window.setTimeout(() => carregar(a, a.indice), 600);
        }
      }
    },
    { threshold: [0, 0.5] },
  );

  // O dedo encostou ou o mouse chegou: a foto seguinte já vem, sem esperar a pausa.
  const chamar = (e: Event) => {
    const li = cartaoDe(e);
    const a = li && abrir(li);
    if (a) carregar(a, a.indice);
  };
  lista.addEventListener('pointerdown', chamar, { passive: true });
  lista.addEventListener('pointerover', chamar, { passive: true });
  // "scroll" não sobe na árvore; na captura, um ouvinte serve para todos os cartões
  lista.addEventListener(
    'scroll',
    (e) => {
      const li = cartaoDe(e);
      const a = li && abertos.get(li);
      if (!a || e.target !== a.trilho) return;
      aoPassar(li, a);
      aoRolar();
    },
    { capture: true, passive: true },
  );
  lista.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-x-passo]');
    const li = cartaoDe(e);
    const a = b && li && abrir(li);
    if (a) irPara(a, passar(a.alvo, Number(b.dataset.xPasso), a.c.fotos.length));
  });
  lista.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const li = cartaoDe(e);
    const a = li && abrir(li);
    if (!a) return;
    e.preventDefault();
    irPara(a, passar(a.alvo, d, a.c.fotos.length));
  });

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
    for (const li of novos) {
      observador.observe(q(li, '.quadro'));
      focos.observe(q(li, '.quadro'));
    }
    chegando.disconnect();
    if (montados < total && novos.length) chegando.observe(novos[novos.length - 1]);
  }
  acrescentar(quantosMontar(guardados, total));
  // voltando de uma ficha: a foto em que a pessoa estava
  if (Array.isArray(fotoGuardada)) {
    const li = [...lista.children].find((x) => (x as HTMLElement).dataset.slug === fotoGuardada[0]) as HTMLElement | undefined;
    const a = li && abrir(li);
    const i = Number(fotoGuardada[1]);
    if (a && Number.isInteger(i) && i > 0 && i < a.c.fotos.length) {
      irPara(a, i, 'instant');
      aoPassar(li, a);
      naTela = li;
    }
  }
  // o roteador já tentou voltar ao lugar, com a lista ainda vazia; ordem nova (recarga) começa do topo
  window.scrollTo({ top: y, behavior: 'instant' });

  // Guarda o lugar quando a rolagem para, e antes de abrir uma ficha.
  function lembrar() {
    for (const a of abertos.values()) a.alvo = a.indice;
    const a = naTela && abertos.get(naTela);
    const foto: Guardado['foto'] = a && a.indice > 0 ? [a.c.slug, a.indice] : undefined;
    guardar({ semente, vistos: vistosAntes, montados, y: Math.round(scrollY), foto }, indice);
  }
  let parou = 0;
  function aoRolar() {
    clearTimeout(parou);
    parou = window.setTimeout(lembrar, 150);
  }
  lembrar();
  addEventListener('scroll', aoRolar, { passive: true });
  // o assento da rolagem (CSS) só liga com os cartões no lugar
  requestAnimationFrame(() => (raiz.dataset.ordenado = ''));
  document.addEventListener(
    'astro:before-swap',
    () => {
      observador.disconnect();
      chegando.disconnect();
      focos.disconnect();
      for (const a of abertos.values()) clearTimeout(a.espera);
      clearTimeout(parou);
      removeEventListener('scroll', aoRolar);
    },
    { once: true },
  );

  // A foto ganha o nome da transição só no item clicado (a ficha usa foto-<slug> na foto principal).
  lista.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a.ligacao');
    if (!a) return;
    const li = a.closest<HTMLElement>('li[data-slug]');
    if (li) naTela = li;
    lembrar();
    for (const img of lista.querySelectorAll<HTMLImageElement>('img[style]')) img.style.viewTransitionName = '';
    // a que está à vista; se ainda não chegou, a principal
    const vista = a.querySelector('.quadro')?.children[(li && abertos.get(li)?.indice) || 0];
    const img = vista instanceof HTMLImageElement ? vista : a.querySelector<HTMLImageElement>('[data-x-foto]');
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
