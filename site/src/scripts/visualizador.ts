// Visualizador de fotos da ficha (components/Visualizador.astro). Deslizar é a rolagem nativa com assento;
// o foco preso, o Esc e a camada por cima de tudo são do <dialog>; a pinça é a do navegador.
// Abrir cria uma entrada no histórico (history.state.visualizador = índice da foto): o botão voltar do
// celular fecha a foto, e quem sai para o iNaturalist e volta reencontra a mesma foto aberta.
import { indiceVisivel, passar, textoContador, vizinhas } from '../lib/galeria';
import { fotoNoTamanho } from '../lib/rotulos';
import { q } from './lugar';

const CHAVE = 'visualizador';
type Item = { link: HTMLAnchorElement; grande: string; miniatura: HTMLImageElement | null; credito: string; origem: string };

/** A página de agora, se tiver visualizador. */
let pagina: { caminho: string; abrir: (i: number) => void; fechar: () => void } | null = null;
/** A entrada atual do histórico é a do visualizador. */
let naEntrada = false;

const estado = (): Record<string, unknown> => (history.state ?? {}) as Record<string, unknown>;
const indiceGuardado = (): number | null => (typeof estado()[CHAVE] === 'number' ? (estado()[CHAVE] as number) : null);

function gravar(i: number, nova: boolean) {
  try {
    // o resto do estado (o índice do roteador) vai junto: para ele, nada mudou de página
    history[nova ? 'pushState' : 'replaceState']({ ...estado(), [CHAVE]: i }, '');
    naEntrada = true;
  } catch {
    /* limite do navegador: segue sem guardar */
  }
}

// Avisado por Base.astro antes do roteador, que refaria a página inteira ao fechar a foto.
addEventListener('voltar-local', (e) => {
  const i = indiceGuardado();
  const eraNossa = naEntrada;
  naEntrada = i !== null;
  if (!pagina || pagina.caminho !== location.pathname || (i === null && !eraNossa)) return;
  e.preventDefault();
  if (i === null) pagina.fechar();
  else pagina.abrir(i);
});

function iniciar() {
  const achado = document.querySelector<HTMLDialogElement>('dialog[data-visualizador]');
  if (!achado) {
    pagina = null;
    return;
  }
  if (achado.dataset.pronto) return;
  const caixa: HTMLDialogElement = achado;
  caixa.dataset.pronto = '1';

  const itens: Item[] = [...document.querySelectorAll<HTMLAnchorElement>('a[data-foto]')].map((link) => {
    const figura = link.closest('figure')!;
    return {
      link,
      grande: link.href,
      miniatura: link.querySelector('img'),
      credito: q(figura, '[data-credito]').textContent ?? '',
      origem: q<HTMLAnchorElement>(figura, '[data-origem]').href,
    };
  });
  const total = itens.length;
  if (!total) return;

  const trilho = q<HTMLElement>(caixa, '[data-v-trilho]');
  const conta = q<HTMLElement>(caixa, '[data-v-conta]');
  const credito = q<HTMLElement>(caixa, '[data-v-credito]');
  const origem = q<HTMLAnchorElement>(caixa, '[data-v-origem]');
  const passos = [...caixa.querySelectorAll<HTMLElement>('[data-v-passo]')];
  let indice = 0;
  /** Para onde a rolagem está indo: setas seguidas somam. */
  let alvo = 0;
  let largura = 0;
  let parou = 0;

  function carregar(i: number) {
    for (const v of vizinhas(i, total)) {
      const lugar = trilho.children[v] as HTMLElement | undefined;
      if (!lugar || lugar.firstElementChild) continue;
      const { grande, miniatura } = itens[v];
      if (miniatura?.complete && miniatura.naturalWidth) lugar.style.backgroundImage = `url("${miniatura.currentSrc}")`;
      const img = new Image();
      img.alt = miniatura?.alt ?? '';
      img.decoding = 'async';
      img.fetchPriority = v === i ? 'high' : 'low';
      img.onload = () => (lugar.style.backgroundImage = '');
      img.onerror = () => {
        if (lugar.style.backgroundImage) img.remove(); // fica a miniatura
        else lugar.textContent = 'A foto não abriu. Confira a internet.';
      };
      img.src = grande;
      lugar.replaceChildren(img);
    }
  }

  function mostrar(i: number) {
    indice = i;
    carregar(i);
    conta.textContent = textoContador(i, total);
    credito.textContent = itens[i].credito;
    origem.href = itens[i].origem;
    for (const b of passos) b.setAttribute('aria-disabled', String(passar(i, Number(b.dataset.vPasso), total) === i));
  }

  function ir(i: number, comportamento: ScrollBehavior = 'instant') {
    alvo = i;
    trilho.scrollTo({ left: i * trilho.clientWidth, behavior: comportamento });
  }
  const mover = (i: number) => {
    carregar(i);
    ir(i, matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth');
  };

  function abrir(i: number) {
    const n = passar(i, 0, total);
    if (!caixa.open) {
      trilho.replaceChildren(...itens.map(() => document.createElement('div')));
      caixa.showModal();
      trilho.toggleAttribute('data-ampliado', (visualViewport?.scale ?? 1) > 1.02);
    }
    largura = trilho.clientWidth;
    mostrar(n);
    ir(n);
  }

  trilho.addEventListener(
    'scroll',
    () => {
      // girou o aparelho: a posição ainda é a da largura antiga
      if (!caixa.open || trilho.clientWidth !== largura) return;
      const i = indiceVisivel(trilho.scrollLeft, largura, total);
      if (i !== indice) mostrar(i);
      clearTimeout(parou);
      parou = window.setTimeout(() => {
        if (!caixa.open) return;
        alvo = indice;
        if (naEntrada && indiceGuardado() !== indice) gravar(indice, false);
      }, 150);
    },
    { passive: true },
  );
  new ResizeObserver(() => {
    if (!caixa.open || trilho.clientWidth === largura) return;
    largura = trilho.clientWidth;
    ir(indice);
  }).observe(trilho);

  for (const b of passos) b.addEventListener('click', () => mover(passar(alvo, Number(b.dataset.vPasso), total)));
  caixa.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const para = { ArrowRight: passar(alvo, 1, total), ArrowLeft: passar(alvo, -1, total), Home: 0, End: total - 1 }[e.key];
    if (para === undefined) return;
    e.preventDefault();
    mover(para);
  });
  q(caixa, '[data-v-fechar]').addEventListener('click', () => caixa.close());
  // X, Esc ou o voltar do Android (que fecha o <dialog> por conta própria): sai também da entrada do histórico
  caixa.addEventListener('close', () => {
    clearTimeout(parou);
    desampliar();
    trilho.replaceChildren();
    itens[indice].link.focus({ preventScroll: true });
    if (naEntrada && pagina?.caminho === location.pathname) history.back();
  });

  itens.forEach(({ link }, i) =>
    link.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      abrir(i);
      gravar(i, true);
    }),
  );

  pagina = {
    caminho: location.pathname,
    abrir,
    fechar: () => caixa.close(),
  };
  const i = indiceGuardado();
  if (i !== null) {
    naEntrada = true;
    abrir(i);
  }
}

/** Fechou com a tela ampliada: a página volta ao tamanho normal (o navegador não tem outro jeito de pedir). */
function desampliar() {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (!meta || !visualViewport || visualViewport.scale <= 1.02) return;
  const antes = meta.content;
  meta.content = `${antes}, maximum-scale=1`;
  setTimeout(() => (meta.content = antes), 100);
}

// Pinça: com a tela ampliada o trilho para de deslizar, e a foto à vista troca para o arquivo original.
visualViewport?.addEventListener('resize', () => {
  const trilho = document.querySelector<HTMLElement>('dialog[data-visualizador][open] [data-v-trilho]');
  if (!trilho) return;
  const escala = visualViewport!.scale;
  trilho.toggleAttribute('data-ampliado', escala > 1.02);
  if (escala < 1.5) return;
  const lugar = trilho.children[indiceVisivel(trilho.scrollLeft, trilho.clientWidth, trilho.children.length)];
  const img = lugar?.querySelector('img');
  if (!img || img.dataset.original) return;
  img.dataset.original = '1';
  const original = new Image();
  original.src = fotoNoTamanho(img.src.replace('/large.', '/medium.'), 'original');
  original.decode().then(() => (img.src = original.src)).catch(() => {});
});

document.addEventListener('astro:page-load', iniciar);
