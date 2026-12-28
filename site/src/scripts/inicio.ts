// Início: CEP, cidade ou localização → município → mapa aproxima, alfinete cai, bioma acende,
// cartão da cidade sobe. O estado final é escrito no DOM antes de animar: se a animação falhar ou for
// pulada (reduzir movimento), o conteúdo já está lá. O mapa (zoom, gestos, municípios) é de
// scripts/mapaInterativo.ts; escolher a cidade no mapa passa pelo mesmo caminho do formulário.
import { lembrarBioma } from '../lib/aparelho';
import { slugBioma } from '../lib/biomas';
import { cidadeLembrada, esquecerCidade, lembrarCidade } from '../lib/lugarLembrado';
import { caixaMunicipio, projetar, type Projecao } from '../lib/mapa';
import { mesmoDesenho } from '../lib/mapaGestos';
import { url } from '../lib/rotas';
import { textoVerPlantas } from '../lib/rotulos';
import type { Bioma, Municipio } from '../lib/tipos';
import { ajustarAspecto, lerCaixa, posicionar, type Caixa } from '../lib/zoom';
import { ligarFormLugar, municipios, q } from './lugar';
import { ligarMapa } from './mapaInterativo';

const RAIO_KM = 260; // meia largura do quadro final: o município e o entorno do bioma
const MENOR_KM = 25; // o mapa aproxima até um quadro de ~25 km de largura

/* Tempos da sequência (ms) */
const T = {
  volta: 520, // se já havia um lugar: o mapa recua para o Brasil inteiro
  zoom: 1150,
  biomas: { atraso: 520, dur: 680 },
  pino: { atraso: 1020, dur: 560 },
  onda: { atraso: 1400, dur: 760 },
  rotulo: { atraso: 1380, dur: 360 },
  cartao: { atraso: 1180, dur: 620 },
};
const SAIDA = 'cubic-bezier(0.16, 1, 0.3, 1)';

const movimentoReduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const telaDeToque = () => matchMedia('(pointer: coarse)').matches;
const telaEstreita = () => matchMedia('(max-width: 59.99rem)').matches; // o mesmo corte de index.astro

/* ---------- página ---------- */

function iniciar() {
  const el = document.querySelector<HTMLElement>('[data-inicio]');
  if (!el || el.dataset.pronto) return;
  const raiz: HTMLElement = el;
  raiz.dataset.pronto = '1';
  // O início abre sem bioma; numa navegação do ClientRouter o tingimento anterior pode sobrar.
  delete document.documentElement.dataset.bioma;

  const proj = JSON.parse(raiz.dataset.projecao ?? '{}') as Projecao;
  const contagens = JSON.parse(raiz.dataset.contagens ?? '{}') as Record<string, Partial<Record<Bioma, number>>>;

  const titulo = q<HTMLElement>(raiz, 'h1');
  const form = q<HTMLFormElement>(raiz, '[data-form-lugar]');
  const campoCep = q<HTMLInputElement>(form, '[data-cep]');

  const figura = q<HTMLElement>(raiz, '[data-mapa]');
  const svg = q<SVGSVGElement>(figura, '[data-mapa-svg]');
  const biomas = [...svg.querySelectorAll<SVGPathElement>('.bioma')];
  const alfinete = q<SVGSVGElement>(figura, '[data-alfinete]');
  const onda = q<HTMLElement>(figura, '[data-onda]');
  const nomeLugar = q<HTMLElement>(figura, '[data-nome-lugar]');
  const coordenadas = q<HTMLElement>(figura, '[data-coordenadas]');

  const legenda = q<HTMLElement>(raiz, '[data-legenda]');
  const cartao = q<HTMLElement>(raiz, '[data-cartao]');
  const pe = cartao.parentElement ?? cartao; // onde os dois se revezam, no pé do mapa
  const rLugar = q<HTMLElement>(cartao, '[data-r-lugar]');
  const rBioma = q<HTMLElement>(cartao, '[data-r-bioma]');
  const rBiomaNome = q<HTMLElement>(cartao, '[data-r-bioma-nome]');
  const rTambem = q<HTMLElement>(cartao, '[data-r-tambem]');
  const rVer = q<HTMLAnchorElement>(cartao, '[data-r-ver]');
  const rVerTexto = q<HTMLElement>(cartao, '[data-r-ver-texto]');
  const rFechar = q<HTMLButtonElement>(cartao, '[data-r-fechar]');
  const rotuloMapa = svg.getAttribute('aria-label') ?? '';

  /** Celular com a cidade escolhida: o mapa ocupa o lugar do título e do formulário (index.astro). */
  const formEscondido = () => campoCep.getClientRects().length === 0;

  const controle = ligarFormLugar(form, {
    mostrar: (m, _atual, aoMostrar) => mostrar(m, aoMostrar),
    aoTrocar: () => {
      if (formEscondido()) esquecerLugar();
    },
  });
  const { dizer } = controle;

  /* ----- mapa ----- */

  let caixaFinal: Caixa | null = null; // caixa do lugar (antes de ajustar ao quadro)
  let pontoFinal: [number, number] | null = null;
  let animacoes: Animation[] = [];
  let tingir = 0;
  let porMapa = false; // a próxima chamada de mostrar() veio de um toque no mapa
  let largura = innerWidth; // da tela, na última vez que o lugar foi enquadrado

  const mapa = ligarMapa(figura, {
    minW: (MENOR_KM / 111.32) * proj.k,
    municipios,
    escolher: (m) => {
      porMapa = true;
      controle.escolher(m);
    },
    obstaculos: () => [pe],
    // celular: ao entrar num estado o quadro do mapa cresce até quase a tela toda (index.astro); com a
    // cidade escolhida ele já é grande e fica como está
    aoExplorar: (sim) => {
      const cresce = sim && svg.dataset.estado !== 'achado';
      raiz.toggleAttribute('data-explorando', cresce);
      if (cresce && telaEstreita()) {
        const topo = figura.getBoundingClientRect().top;
        window.scrollTo({ top: scrollY + topo - 8, behavior: movimentoReduzido() ? 'instant' : 'smooth' });
      }
    },
    celular: telaEstreita,
    // Se o quadro mudar de forma (girar o celular), o lugar continua no alfinete, a não ser que a
    // pessoa já tenha mexido no mapa.
    reenquadrar: () => {
      if (!caixaFinal || !pontoFinal) return null;
      const girou = innerWidth !== largura;
      largura = innerWidth;
      if (girou && formEscondido()) subirAteOMapa();
      return mapa.mexido ? null : destinoNoQuadro();
    },
  });

  /**
   * Celular com a cidade escolhida: mapa e cartão cabem na tela com a página no topo. Numa tela baixa
   * (celular deitado) o cartão sobe por cima do mapa; aí o cabeçalho sai para dar lugar aos dois.
   */
  function subirAteOMapa() {
    window.scrollTo({ top: 0, behavior: 'instant' });
    const coberto = figura.getBoundingClientRect().bottom - pe.getBoundingClientRect().top - 1; // 1: o fio comum
    const cabecalho = raiz.getBoundingClientRect().top;
    if (coberto > 0) window.scrollTo({ top: Math.min(coberto, cabecalho), behavior: 'instant' });
  }

  function destinoNoQuadro(): Caixa {
    const c = ajustarAspecto(caixaFinal!, mapa.aspecto());
    const [fx, fy] = mapa.pouso();
    return posicionar(c, pontoFinal!, fx, fy);
  }

  function pararTudo() {
    mapa.parar();
    clearTimeout(tingir);
    for (const a of animacoes) a.cancel();
    animacoes = [];
  }

  function animar(el: Element, quadros: Keyframe[], dur: number, atraso: number, easing = SAIDA) {
    const a = el.animate(quadros, { duration: dur, delay: atraso, easing, fill: 'backwards' });
    animacoes.push(a);
    return a;
  }

  function formatarCoord(v: number, pos: string, neg: string) {
    return `${Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}° ${v < 0 ? neg : pos}`;
  }

  /**
   * Mostra o lugar; devolve false se não mostrou. `aoMostrar` acerta o formulário junto com a tela.
   * `pronto`: a pessoa voltou ao início, e o lugar já entra no estado final, sem animar nem mexer no foco.
   */
  function mostrar(m: Municipio, aoMostrar?: () => void, pronto = false): boolean {
    const doMapa = porMapa;
    porMapa = false;
    const bioma = m.b[0];
    if (!bioma) {
      dizer('Não sabemos o bioma desse município. Tente outro lugar.', 'erro');
      return false;
    }
    const slug = slugBioma(bioma);
    const total = contagens[m.uf]?.[bioma] ?? 0;
    const reduzido = pronto || movimentoReduzido();
    // Celular: cor da página, biomas e cartão animando junto com o zoom derrubavam os quadros (medido num
    // Android). Lá os biomas e o cartão já entram prontos, e a página acende quando o alfinete encosta.
    const leve = telaDeToque();

    // 1. Lê o que está na tela agora (inclusive no meio de uma animação anterior).
    const coresAntes =
      leve || reduzido
        ? []
        : biomas.map((p) => {
            const s = getComputedStyle(p);
            return { fill: s.fill, opacity: s.opacity };
          });
    const quadroAntes = mapa.quadro();
    const caixaAntes = mapa.caixa();
    const vinhaDeUmLugar = svg.dataset.estado === 'achado';
    pararTudo();
    lembrarBioma(slug); // a ficha aberta depois se tinge deste bioma, se a planta for de lá
    lembrarCidade(m);

    // 2. Escreve o estado final. Tudo o que muda o tamanho do quadro do mapa vem antes das medidas.
    mapa.encerrarExploracao();
    preencherCartao(m, bioma, slug, total);
    svg.dataset.estado = 'achado';
    raiz.dataset.estado = 'achado';
    aoMostrar?.();
    const outros = m.b.slice(1);
    dizer(
      `${m.n}-${m.uf}: ${bioma}${outros.length ? ` (também ${outros.join(', ')})` : ''}. ` +
        (total === 1 ? '1 planta nativa da região.' : total ? `${total} plantas nativas da região.` : ''),
    );
    if (leve && !pronto) rBioma.focus({ preventScroll: true }); // o teclado fecha
    if (formEscondido()) subirAteOMapa();

    for (const p of biomas) p.classList.toggle('ativo', p.dataset.bioma === slug);
    svg.setAttribute('aria-label', `Mapa dos biomas do Brasil, aproximado em ${m.n}-${m.uf}, no bioma ${bioma}`);
    coordenadas.textContent = `${formatarCoord(m.lat, 'N', 'S')}  ${formatarCoord(m.lon, 'L', 'O')}`;
    coordenadas.hidden = false;
    largura = innerWidth;
    caixaFinal = lerCaixa(caixaMunicipio(m, proj, RAIO_KM));
    pontoFinal = projetar(m.lon, m.lat, proj);
    mapa.destacar(m);
    mapa.marcar(pontoFinal, `${m.n}\u00a0·\u00a0${m.uf}`); // a sigla nunca fica sozinha numa linha
    // o quadro pode ter crescido e mudado de lugar: a câmera parte do que a pessoa estava vendo
    const de = mesmoDesenho(caixaAntes, quadroAntes, mapa.quadro());
    let para = destinoNoQuadro();
    if (doMapa && de.w < para.w) {
      // escolhida no mapa já aproximado: só leva a cidade ao alfinete, sem afastar
      caixaFinal = { ...de };
      para = destinoNoQuadro();
    }
    mapa.aplicar(para);

    // O mapa e o botão precisam caber na tela para a sequência ser vista: se não cabem, sobe até o mapa.
    const topo = mapa.quadro().y;
    if (!pronto && (topo < 0 || rVer.getBoundingClientRect().bottom > innerHeight)) {
      window.scrollTo({ top: scrollY + topo - 8, behavior: reduzido ? 'instant' : 'smooth' });
    }

    if (reduzido) {
      document.documentElement.dataset.bioma = slug;
      return true;
    }

    // 3. Anima do que estava na tela até o estado final. Se o lugar novo está fora do quadro de
    // um lugar anterior, a câmera recua ao Brasil antes de mergulhar.
    const [px, py] = pontoFinal;
    const fora = px < de.x || px > de.x + de.w || py < de.y || py > de.y + de.h;
    const recua = vinhaDeUmLugar && fora;
    const partida = recua ? mapa.casa() : de; // de onde a câmera mergulha
    mapa.aplicar(de);
    mapa.viajar([...(recua ? [{ de, para: partida, dur: T.volta }] : []), { de: partida, para, dur: T.zoom }]);
    const extra = recua ? T.volta : 0;

    tingir = window.setTimeout(() => {
      if (raiz.isConnected) document.documentElement.dataset.bioma = slug; // a pessoa pode ter saído
    }, extra + (leve ? T.pino.atraso + 350 : T.biomas.atraso));

    coresAntes.forEach((antes, i) => {
      const depois = getComputedStyle(biomas[i]);
      animar(
        biomas[i],
        [antes, { fill: depois.fill, opacity: depois.opacity }],
        T.biomas.dur,
        extra + T.biomas.atraso,
      );
    });

    // Alfinete: cai do alto, encosta, assenta com um leve achatamento.
    animar(
      alfinete,
      [
        { transform: 'translateY(-3.5rem)', opacity: 0, easing: 'cubic-bezier(0.55, 0, 0.9, 0.4)' },
        { transform: 'translateY(0)', opacity: 1, offset: 0.62, easing: 'ease-out' },
        { transform: 'scale(1.08, 0.88)', offset: 0.78, easing: 'ease-in-out' },
        { transform: 'scale(1)' },
      ],
      T.pino.dur,
      extra + T.pino.atraso,
      'linear',
    );
    animar(
      onda,
      [
        // começa invisível: com fill 'backwards' o primeiro quadro vale durante a espera
        { transform: 'scale(0.3)', opacity: 0 },
        { transform: 'scale(0.4)', opacity: 0.9, offset: 0.06 },
        { transform: 'scale(2.6)', opacity: 0 },
      ],
      T.onda.dur,
      extra + T.onda.atraso,
    );
    animar(
      nomeLugar,
      [
        { opacity: 0, transform: 'translateX(-0.5rem)' },
        { opacity: 1, transform: 'none' },
      ],
      T.rotulo.dur,
      extra + T.rotulo.atraso,
    );
    animar(coordenadas, [{ opacity: 0 }, { opacity: 1 }], T.rotulo.dur, extra + T.rotulo.atraso);

    // Cartão sobe do pé do quadro.
    if (!leve) {
      animar(
        pe,
        [
          { clipPath: 'inset(100% -2rem 0 -2rem)', transform: 'translateY(1.5rem)' },
          { clipPath: 'inset(-2rem -2rem -2rem -2rem)', transform: 'none' },
        ],
        T.cartao.dur,
        extra + T.cartao.atraso,
      );
    }
    return true;
  }

  /** O X do cartão: volta ao começo (título, CEP e chave das cores, sem alfinete), com o mapa onde está. */
  function esquecerLugar() {
    esquecerCidade();
    const formVolta = formEscondido();
    pararTudo();
    caixaFinal = null;
    pontoFinal = null;
    legenda.hidden = false;
    cartao.hidden = true;
    delete svg.dataset.estado;
    delete raiz.dataset.estado;
    delete document.documentElement.dataset.bioma;
    for (const p of biomas) p.classList.remove('ativo');
    coordenadas.hidden = true;
    svg.setAttribute('aria-label', rotuloMapa);
    controle.limpar();
    // o mapa por último: ele mede o quadro, já do tamanho do começo
    mapa.encerrarExploracao();
    mapa.marcar(null);
    mapa.esquecer();
    if (formVolta) window.scrollTo({ top: 0, behavior: 'instant' });
    // no celular o foco no campo abriria o teclado
    (telaDeToque() ? titulo : campoCep).focus({ preventScroll: true });
  }
  rFechar.addEventListener('click', esquecerLugar);

  function preencherCartao(m: Municipio, bioma: Bioma, slug: string, total: number) {
    legenda.hidden = true;
    cartao.hidden = false;
    cartao.dataset.bioma = slug; // já na cor do bioma, antes de a página acender
    rBiomaNome.textContent = bioma;
    rLugar.textContent = `${m.n}-${m.uf}`; // linha própria abaixo do bioma (Legenda.astro)
    const outros = m.b.slice(1);
    rTambem.hidden = outros.length === 0;
    rTambem.textContent = outros.length ? `Também: ${outros.join(', ')}` : '';
    rVer.href = url(`onde/?m=${m.g}&b=${slug}`);
    q<HTMLAnchorElement>(cartao, '[data-r-mudas]').hash = m.uf.toLowerCase();
    rVerTexto.textContent = textoVerPlantas(total);
  }

  const lembrada = cidadeLembrada();
  if (lembrada) mostrar(lembrada, undefined, true);
}

// after-swap: na volta ao início, a cidade já está no mapa antes de a página nova aparecer
document.addEventListener('astro:after-swap', iniciar);
document.addEventListener('astro:page-load', iniciar);
