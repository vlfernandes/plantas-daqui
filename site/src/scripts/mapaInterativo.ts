// Mapa do início com zoom: Brasil → estado → município (components/Mapa.astro).
//
// Gestos
// - Computador: roda (ou pinça do trackpad) aproxima no ponto do cursor; arrastar move; passar o mouse
//   mostra o nome; clicar num estado aproxima até ele; clicar num município escolhe a cidade.
// - Celular: um dedo continua rolando a página (touch-action: pan-x pan-y); dois dedos aproximam e
//   movem o mapa (pinça). Tocar num estado aproxima até ele; tocar num município mostra o nome e tocar
//   de novo escolhe. Se um dedo tenta mover o mapa já aproximado, aparece "Use dois dedos".
// - Botões +, − e "Brasil" no canto; Esc volta um nível (tira o realce, depois volta ao Brasil).
//
// Toda escrita do viewBox passa por aplicar(): ela também decide o nível (brasil/estado), posiciona o
// alfinete e o rótulo (HTML por cima, em pixels) e o estado dos botões.
import { carregarJson } from '../lib/dados';
import { arrastar, limitar, nivelDaCaixa, zoomNoPonto, type Limites } from '../lib/mapaGestos';
import type { Municipio } from '../lib/tipos';
import { NOME_UF } from '../lib/ufs';
import {
  ajustarAspecto,
  centralizarEm,
  escreverCaixa,
  interpolarCaixa,
  lerCaixa,
  pontoNaTela,
  suavizar,
  type Caixa,
} from '../lib/zoom';
import { q } from './lugar';

type MalhaUf = {
  uf: string;
  caixa: number[];
  municipios: { id: number; d: string }[];
};
export type Trecho = { de: Caixa; para: Caixa; dur: number };
type Ponto = { x: number; y: number };

export type OpcoesMapa = {
  /** Largura mínima do quadro em unidades do mapa (~25 km). */
  minW: number;
  municipios: () => Promise<Municipio[]>;
  /** A pessoa escolheu a cidade no mapa: mesmo caminho do formulário. */
  escolher: (m: Municipio) => void;
  /** Quando o quadro muda de forma: devolve a caixa a usar, ou null para manter o centro. */
  reenquadrar?: () => Caixa | null;
};

export type ControleMapa = {
  caixa(): Caixa;
  /** O Brasil inteiro no quadro (alinhado no topo, como antes do zoom). */
  casa(): Caixa;
  aspecto(): number;
  aplicar(c: Caixa): void;
  viajar(trechos: Trecho[], aoTerminar?: () => void): void;
  parar(): void;
  /** Ponto do alfinete (coordenadas do mapa), ou null. */
  marcar(ponto: readonly [number, number] | null): void;
  /** Carrega a UF do município e desenha o contorno dele. */
  destacar(m: Municipio): void;
  /** A pessoa mexeu no mapa desde a última viagem do início. */
  readonly mexido: boolean;
  animando(): boolean;
};

const NS = 'http://www.w3.org/2000/svg';
const ICONE = (d: string) =>
  `<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="${d}"></path></svg>`;
// Só existe com JS (sem JS o mapa é o de sempre, sem controles); estilos em components/Mapa.astro.
const SOBREPOSICOES = `
<span class="rotulo-mapa" aria-hidden="true" data-rotulo hidden><span data-rotulo-nome></span><span class="dica-toque" data-rotulo-dica></span></span>
<div class="controles" role="group" aria-label="Zoom do mapa" data-controles>
<button type="button" aria-label="Aproximar" title="Aproximar" data-zoom="mais">${ICONE('M4 10h12M10 4v12')}</button>
<button type="button" aria-label="Afastar" title="Afastar" data-zoom="menos">${ICONE('M4 10h12')}</button>
<button type="button" class="brasil" aria-label="Ver o Brasil inteiro" title="Ver o Brasil inteiro" data-zoom="brasil">${ICONE(
  // silhueta do Brasil (malha do IBGE, simplificada)
  'M7.4 9.3L8.6 11L8.5 12.9L10 13.8L10.3 14.7L9 16.3L10.6 17.5L11.9 16L12.3 14.6L13.9 13.5L15.5 12.6L16 11.3L17 8.4L17.9 7.3L18 6.7L17.9 6.3L17 5.6L15.3 4.8L13.4 4L11.7 3.2L9.8 2.5L8.1 3L6.3 2.6L5.1 3.2L3.6 2.8L3.6 5.3L2 6.5L2.7 7.8L4.9 7.7Z',
)}</button>
</div>
<p class="aviso-mapa" role="status" data-aviso></p>
<p class="dica-gesto" aria-hidden="true" data-dica hidden>Use dois dedos para mover o mapa</p>`;
const RETANGULO_FORA = 'M-4000,-4000H4800V4800H-4000Z'; // véu: tudo menos os municípios do foco (evenodd)
const T_ESTADO = 680; // mergulho até um estado
const T_BOTAO = 360;
const T_BRASIL = 560;
const movimentoReduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const distancia = (a: Ponto, b: Ponto) => Math.hypot(a.x - b.x, a.y - b.y);

export function ligarMapa(figura: HTMLElement, op: OpcoesMapa): ControleMapa {
  const svg = q<SVGSVGElement>(figura, '[data-mapa-svg]');
  const grupoMunicipios = q<SVGGElement>(svg, '[data-municipios]');
  const veu = q<SVGPathElement>(svg, '[data-veu]');
  const foraDoFoco = q<SVGPathElement>(svg, '[data-fora-do-foco]');
  const realce = q<SVGPathElement>(svg, '[data-realce]');
  const escolhido = q<SVGPathElement>(svg, '[data-escolhido]');
  const estados = [...svg.querySelectorAll<SVGPathElement>('[data-uf]')];
  const marcador = q<HTMLElement>(figura, '[data-marcador]');
  figura.querySelector('[data-coordenadas]')!.insertAdjacentHTML('beforebegin', SOBREPOSICOES);
  const rotulo = q<HTMLElement>(figura, '[data-rotulo]');
  const rotuloNome = q<HTMLElement>(figura, '[data-rotulo-nome]');
  const rotuloDica = q<HTMLElement>(figura, '[data-rotulo-dica]');
  const controles = q<HTMLElement>(figura, '[data-controles]');
  const btnMais = q<HTMLButtonElement>(controles, '[data-zoom="mais"]');
  const btnMenos = q<HTMLButtonElement>(controles, '[data-zoom="menos"]');
  const btnBrasil = q<HTMLButtonElement>(controles, '[data-zoom="brasil"]');
  const aviso = q<HTMLElement>(figura, '[data-aviso]');
  const dica = q<HTMLElement>(figura, '[data-dica]');

  const caixaBrasil = lerCaixa(svg.getAttribute('viewBox') ?? '0 0 800 800');
  figura.dataset.interativo = '';

  /* ---------- quadro e limites ---------- */

  let tela = { w: 1, h: 1 };
  const medir = () => {
    const r = svg.getBoundingClientRect();
    tela = { w: Math.max(1, r.width), h: Math.max(1, r.height) };
  };
  medir();
  const aspecto = () => tela.w / tela.h;
  const casa = () => ajustarAspecto(caixaBrasil, aspecto(), 0);

  let regioes: Caixa[] | null = null; // caixas dos estados (getBBox), medidas uma vez
  const lim = (): Limites => {
    regioes ??= estados.map((p) => {
      const b = p.getBBox();
      return { x: b.x, y: b.y, w: b.width, h: b.height };
    });
    return { casa: casa(), minW: op.minW, regioes };
  };
  const naCasa = (c: Caixa) => c.w >= casa().w * 0.995;

  let atual: Caixa = casa();
  let mexido = false;

  /* ---------- sobreposições (alfinete, rótulo) ---------- */

  let pontoAlfinete: readonly [number, number] | null = null;
  let ancoraRotulo: [number, number] | null = null;

  function posicionar() {
    if (pontoAlfinete) {
      const [x, y] = pontoNaTela(atual, pontoAlfinete, tela);
      marcador.style.left = `${x}px`;
      marcador.style.top = `${y}px`;
    }
    if (ancoraRotulo && !rotulo.hidden) {
      const [x, y] = pontoNaTela(atual, ancoraRotulo, tela);
      // dentro do quadro e fora da coluna de botões (canto de cima à direita)
      const meia = rotulo.offsetWidth / 2 + 6;
      const direita =
        y < controles.offsetTop + controles.offsetHeight + rotulo.offsetHeight + 16
          ? tela.w - controles.offsetWidth - 18
          : tela.w;
      rotulo.style.left = `${Math.min(direita - meia, Math.max(meia, x))}px`;
      rotulo.style.top = `${Math.max(rotulo.offsetHeight + 12, y)}px`;
    }
  }

  function atualizarBotoes() {
    const longe = naCasa(atual);
    const perto = atual.w <= op.minW * 1.01;
    btnMais.setAttribute('aria-disabled', String(perto));
    btnMenos.setAttribute('aria-disabled', String(longe));
    btnBrasil.setAttribute('aria-disabled', String(longe));
  }

  function aplicar(c: Caixa) {
    atual = c;
    svg.setAttribute('viewBox', escreverCaixa(c));
    const nivel = nivelDaCaixa(c);
    if (figura.dataset.nivel !== nivel) figura.dataset.nivel = nivel;
    // fio dos municípios: mais leve com o estado inteiro na tela, mais firme bem perto
    const escala = caixaBrasil.w / Math.min(c.w, c.h);
    figura.style.setProperty('--opacidade-municipios', String(Math.min(0.62, Math.max(0.2, 0.08 + escala * 0.028))));
    posicionar();
    atualizarBotoes();
  }

  /* ---------- câmera ---------- */

  let quadroViagem = 0;
  let quadroRoda = 0;
  let viajando = false;
  let fimViagem: Caixa | null = null; // fim da viagem em curso

  function parar() {
    cancelAnimationFrame(quadroViagem);
    cancelAnimationFrame(quadroRoda);
    viajando = false;
    alvoRoda = null;
  }

  /** Percorre as caixas em sequência com requestAnimationFrame (o viewBox não é animável por CSS). */
  function viajar(trechos: Trecho[], aoTerminar?: () => void) {
    parar();
    if (!trechos.length) return;
    if (movimentoReduzido()) {
      aplicar(trechos[trechos.length - 1].para);
      aoTerminar?.();
      return;
    }
    viajando = true;
    fimViagem = trechos[trechos.length - 1].para;
    let i = 0;
    let inicio = performance.now();
    const passo = (agora: number) => {
      if (!svg.isConnected) return;
      const t = trechos[i];
      const u = Math.min(1, (agora - inicio) / t.dur);
      aplicar(interpolarCaixa(t.de, t.para, suavizar(u)));
      if (u < 1) {
        quadroViagem = requestAnimationFrame(passo);
      } else if (++i < trechos.length) {
        inicio = agora;
        quadroViagem = requestAnimationFrame(passo);
      } else {
        viajando = false;
        aoTerminar?.();
      }
    };
    quadroViagem = requestAnimationFrame(passo);
  }

  function irPara(para: Caixa, dur: number) {
    mexido = true;
    viajar([{ de: atual, para, dur }], revisarFoco);
  }

  /* ---------- foco: o estado cujos municípios estão desenhados ---------- */

  let focoUf: string | null = null;
  let carregandoUf: string | null = null;
  let pedidoFoco = 0;
  let escolhidoId: number | null = null;
  const caminhos = new Map<number, string>(); // id → d, de todas as UFs já carregadas
  let nomesP: Promise<Map<number, Municipio>> | null = null;
  const nomes = () => {
    nomesP ??= op.municipios().then((l) => new Map(l.map((m) => [m.g, m])));
    nomesP.catch(() => (nomesP = null));
    return nomesP;
  };
  let nomesCarregados: Map<number, Municipio> | null = null;

  function avisar(texto: string, tipo: 'info' | 'erro' = 'info') {
    aviso.textContent = texto;
    aviso.dataset.tipo = tipo;
  }

  async function focar(uf: string): Promise<boolean> {
    if (uf === focoUf) return true;
    const meu = ++pedidoFoco;
    carregandoUf = uf;
    const espera = window.setTimeout(() => {
      if (meu === pedidoFoco) avisar(`Carregando os municípios de ${NOME_UF[uf] ?? uf}…`);
    }, 220);
    let malha: MalhaUf;
    try {
      [malha, nomesCarregados] = await Promise.all([carregarJson<MalhaUf>(`dados/malhas/${uf}.json`), nomes()]);
    } catch {
      clearTimeout(espera);
      if (meu === pedidoFoco) {
        carregandoUf = null;
        soltarFoco(); // o véu do estado anterior não pode cobrir o estado que a pessoa pediu
        avisar('Não deu para carregar os municípios. Toque no estado para tentar de novo.', 'erro');
      }
      return false;
    }
    clearTimeout(espera);
    if (meu !== pedidoFoco || !svg.isConnected) return false;
    carregandoUf = null;
    avisar('');
    desenharFoco(uf, malha);
    return true;
  }

  function soltarFoco() {
    focoUf = null;
    delete figura.dataset.foco;
    grupoMunicipios.replaceChildren();
    veu.removeAttribute('d');
    foraDoFoco.removeAttribute('d');
    for (const p of estados) p.removeAttribute('data-foco-uf');
    limparRealce();
  }

  function desenharFoco(uf: string, malha: MalhaUf) {
    const frag = document.createDocumentFragment();
    for (const m of malha.municipios) {
      caminhos.set(m.id, m.d);
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', m.d);
      p.dataset.id = String(m.id);
      frag.append(p);
    }
    const reduzido = movimentoReduzido();
    if (!reduzido) grupoMunicipios.dataset.entrando = '';
    grupoMunicipios.replaceChildren(frag);
    const todos = malha.municipios.map((m) => m.d).join('');
    veu.setAttribute('d', RETANGULO_FORA + todos);
    foraDoFoco.setAttribute('d', RETANGULO_FORA + todos);
    for (const p of estados) p.toggleAttribute('data-foco-uf', p.dataset.uf === uf);
    focoUf = uf;
    figura.dataset.foco = uf;
    if (!reduzido) requestAnimationFrame(() => requestAnimationFrame(() => delete grupoMunicipios.dataset.entrando));
    if (escolhidoId !== null && caminhos.has(escolhidoId)) escolhido.setAttribute('d', caminhos.get(escolhidoId)!);
  }

  const estadoEm = (x: number, y: number) => {
    const pt = new DOMPoint(x, y);
    return estados.find((p) => p.isPointInFill(pt));
  };

  /** Depois de um gesto: com o mapa perto, o foco segue o estado sob o centro do quadro. */
  function revisarFoco() {
    if (nivelDaCaixa(atual) !== 'estado') return;
    const cx = atual.x + atual.w / 2;
    const cy = atual.y + atual.h / 2;
    const focado = focoUf ? estados.find((p) => p.dataset.uf === focoUf) : undefined;
    if (focado) {
      const pt = new DOMPoint(cx, cy);
      // o alfinete dentro do quadro e do estado em foco também segura o foco
      const alf = pontoAlfinete;
      const alfNoQuadro =
        alf && alf[0] > atual.x && alf[0] < atual.x + atual.w && alf[1] > atual.y && alf[1] < atual.y + atual.h;
      if (focado.isPointInFill(pt) || (alfNoQuadro && focado.isPointInFill(new DOMPoint(alf[0], alf[1])))) return;
    }
    const uf = estadoEm(cx, cy)?.dataset.uf;
    if (uf && uf !== focoUf && uf !== carregandoUf) void focar(uf);
  }

  function entrarNoEstado(p: SVGPathElement) {
    const uf = p.dataset.uf!;
    limparRealce();
    const b = p.getBBox();
    const destino = limitar(centralizarEm({ x: b.x, y: b.y, w: b.width, h: b.height }, aspecto(), 0.06), lim());
    // perto de um estado vizinho, tocar nele só troca o foco (nunca afasta)
    if (destino.w < atual.w * 0.98) irPara(destino, T_ESTADO);
    else mexido = true;
    void focar(uf);
  }

  /* ---------- realce e rótulo ---------- */

  let realceId: number | null = null;
  let rotuloUf: string | null = null;
  const toqueAgora = () => ultimoTipo === 'touch';

  function mostrarRotulo(nome: string, dicaTexto: string, ancora: [number, number]) {
    rotuloNome.textContent = nome;
    rotuloDica.textContent = dicaTexto;
    ancoraRotulo = ancora;
    rotulo.hidden = false;
    posicionar();
  }
  function esconderRotulo() {
    rotulo.hidden = true;
    ancoraRotulo = null;
    rotuloUf = null;
  }

  function realcar(id: number) {
    const d = caminhos.get(id);
    const m = nomesCarregados?.get(id);
    if (!d || !m) return;
    if (realceId === id && !rotulo.hidden) return;
    realceId = id;
    rotuloUf = null;
    realce.setAttribute('d', d);
    const alvo = grupoMunicipios.querySelector<SVGPathElement>(`[data-id="${id}"]`);
    const b = alvo?.getBBox();
    mostrarRotulo(
      m.n,
      toqueAgora() ? 'Toque de novo para ver as plantas' : 'Clique para ver as plantas',
      b ? [b.x + b.width / 2, b.y] : [atual.x + atual.w / 2, atual.y + atual.h / 2],
    );
  }
  function limparRealce() {
    realceId = null;
    realce.removeAttribute('d');
    esconderRotulo();
  }
  function rotularEstado(p: SVGPathElement) {
    const uf = p.dataset.uf!;
    if (rotuloUf === uf) return;
    realceId = null;
    realce.removeAttribute('d');
    const b = p.getBBox();
    mostrarRotulo(NOME_UF[uf] ?? uf, '', [b.x + b.width / 2, b.y + b.height / 2]);
    rotuloUf = uf;
  }

  function escolherId(id: number) {
    const m = nomesCarregados?.get(id);
    if (!m) return;
    limparRealce();
    op.escolher(m);
  }

  /** Toque ou clique sem arrastar. */
  function tocar(alvo: EventTarget | null, tipo: string) {
    const el = alvo instanceof Element ? alvo : null;
    const muni = el?.closest<SVGPathElement>('[data-id]');
    if (muni && nivelDaCaixa(atual) === 'estado') {
      const id = Number(muni.dataset.id);
      if (tipo !== 'touch' || realceId === id) escolherId(id);
      else realcar(id);
      return;
    }
    const estado = el?.closest<SVGPathElement>('[data-uf]');
    if (estado) {
      entrarNoEstado(estado);
      return;
    }
    limparRealce();
  }

  /* ---------- ponteiros: arrasto (mouse), pinça (dois dedos), toques ---------- */

  let ultimoTipo = 'mouse';
  const ponto = (e: PointerEvent): Ponto => {
    const r = svg.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  let arrasto: {
    id: number;
    ini: Ponto;
    c0: Caixa;
    alvo: EventTarget | null;
    moveu: boolean;
  } | null = null;
  const toques = new Map<number, Ponto>();
  let toqueIni: { id: number; p: Ponto; alvo: EventTarget | null } | null = null;
  let pinca: { c0: Caixa; a0: Ponto; b0: Ponto } | null = null;
  let pincou = false;

  svg.addEventListener('pointerdown', (e) => {
    ultimoTipo = e.pointerType;
    if (e.pointerType === 'touch') {
      toques.set(e.pointerId, ponto(e));
      if (toques.size === 1) {
        toqueIni = { id: e.pointerId, p: ponto(e), alvo: e.target };
      } else if (toques.size === 2) {
        parar();
        const [a, b] = [...toques.values()];
        pinca = { c0: atual, a0: a, b0: b };
        pincou = true;
        toqueIni = null;
        mexido = true;
      }
      return;
    }
    if (e.button !== 0) return;
    parar();
    arrasto = {
      id: e.pointerId,
      ini: ponto(e),
      c0: atual,
      alvo: e.target,
      moveu: false,
    };
    svg.setPointerCapture(e.pointerId);
  });

  svg.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') {
      if (!toques.has(e.pointerId)) return;
      toques.set(e.pointerId, ponto(e));
      if (pinca && toques.size >= 2) {
        const [a, b] = [...toques.values()];
        const d0 = distancia(pinca.a0, pinca.b0);
        const f = d0 > 0 ? distancia(a, b) / d0 : 1;
        const m0 = {
          x: (pinca.a0.x + pinca.b0.x) / 2 / tela.w,
          y: (pinca.a0.y + pinca.b0.y) / 2 / tela.h,
        };
        const m1 = { x: (a.x + b.x) / 2 / tela.w, y: (a.y + b.y) / 2 / tela.h };
        const z = zoomNoPonto(pinca.c0, f, m0.x, m0.y, lim());
        aplicar(arrastar(z, m1.x - m0.x, m1.y - m0.y, lim()));
      }
      return;
    }
    if (arrasto && e.pointerId === arrasto.id) {
      const p = ponto(e);
      if (!arrasto.moveu && distancia(p, arrasto.ini) < 4) return;
      if (!arrasto.moveu) {
        arrasto.moveu = true;
        figura.dataset.arrastando = '';
        esconderRotulo();
        realceId = null;
        realce.removeAttribute('d');
      }
      mexido = true;
      aplicar(arrastar(arrasto.c0, (p.x - arrasto.ini.x) / tela.w, (p.y - arrasto.ini.y) / tela.h, lim()));
      return;
    }
    if (e.pointerType === 'mouse' && !arrasto) pairar(e.target);
  });

  /** Mouse parado sobre o mapa: nome do município (nível estado) ou do estado. */
  function pairar(alvo: EventTarget | null) {
    const el = alvo instanceof Element ? alvo : null;
    const muni = el?.closest<SVGPathElement>('[data-id]');
    if (muni && nivelDaCaixa(atual) === 'estado') {
      realcar(Number(muni.dataset.id));
      return;
    }
    const estado = el?.closest<SVGPathElement>('[data-uf]');
    if (estado) {
      rotularEstado(estado);
      return;
    }
    if (realceId !== null || rotuloUf !== null) limparRealce();
  }

  function soltar(e: PointerEvent, cancelado: boolean) {
    if (e.pointerType === 'touch') {
      const eraUnico = toques.size === 1 && !pinca;
      toques.delete(e.pointerId);
      if (pinca && toques.size < 2) {
        pinca = null;
        revisarFoco();
      }
      if (!cancelado && toqueIni && toqueIni.id === e.pointerId && !pincou) {
        if (distancia(ponto(e), toqueIni.p) < 10) tocar(toqueIni.alvo, 'touch');
      } else if (cancelado && eraUnico && !pincou) {
        // o navegador ficou com o gesto (rolagem da página): se o mapa está perto, ensina a pinça
        mostrarDica();
      }
      if (toques.size === 0) {
        pincou = false;
        toqueIni = null;
      }
      return;
    }
    if (!arrasto || e.pointerId !== arrasto.id) return;
    const { moveu, alvo } = arrasto;
    arrasto = null;
    delete figura.dataset.arrastando;
    if (cancelado) return;
    if (moveu) revisarFoco();
    else tocar(alvo, e.pointerType);
  }
  svg.addEventListener('pointerup', (e) => soltar(e, false));
  svg.addEventListener('pointercancel', (e) => soltar(e, true));
  svg.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse' && !arrasto) {
      if (realceId !== null || rotuloUf !== null) limparRealce();
    }
  });
  // Dois dedos no mapa nunca dão zoom na página (Safari também manda gesturestart).
  svg.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length > 1) e.preventDefault();
    },
    { passive: false },
  );
  svg.addEventListener('gesturestart', (e) => e.preventDefault());

  let temporizadorDica = 0;
  function mostrarDica() {
    if (naCasa(atual)) return; // no Brasil inteiro, rolar a página é o esperado
    dica.hidden = false;
    clearTimeout(temporizadorDica);
    temporizadorDica = window.setTimeout(() => (dica.hidden = true), 1600);
  }

  /* ---------- roda do mouse e pinça do trackpad ---------- */

  let alvoRoda: Caixa | null = null;
  let ultimaRoda = 0;
  let rodaLivre = false;

  svg.addEventListener(
    'wheel',
    (e) => {
      const agora = performance.now();
      const novoGesto = agora - ultimaRoda > 250;
      ultimaRoda = agora;
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? tela.h : 1);
      if (!dy) return;
      const fator = Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0022));
      const base = alvoRoda ?? atual;
      // Gesto que começa no Brasil inteiro e afasta: a página rola, o mapa não prende a roda.
      if (novoGesto) rodaLivre = fator < 1 && naCasa(base);
      if (rodaLivre) return;
      e.preventDefault();
      cancelAnimationFrame(quadroViagem);
      viajando = false;
      mexido = true;
      const r = svg.getBoundingClientRect();
      alvoRoda = zoomNoPonto(base, fator, (e.clientX - r.left) / tela.w, (e.clientY - r.top) / tela.h, lim());
      if (movimentoReduzido()) {
        aplicar(alvoRoda);
        alvoRoda = null;
        revisarFocoLogo();
        return;
      }
      cancelAnimationFrame(quadroRoda);
      const seguir = () => {
        if (!alvoRoda) return;
        const c = interpolarCaixa(atual, alvoRoda, 0.32);
        if (Math.abs(c.w - alvoRoda.w) < alvoRoda.w * 0.002 && Math.abs(c.x - alvoRoda.x) < alvoRoda.w * 0.002) {
          aplicar(alvoRoda);
          alvoRoda = null;
          revisarFocoLogo();
          return;
        }
        aplicar(c);
        quadroRoda = requestAnimationFrame(seguir);
      };
      quadroRoda = requestAnimationFrame(seguir);
    },
    { passive: false },
  );
  let temporizadorFoco = 0;
  function revisarFocoLogo() {
    clearTimeout(temporizadorFoco);
    temporizadorFoco = window.setTimeout(revisarFoco, 160);
  }

  /* ---------- botões e teclado ---------- */

  controles.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-zoom]');
    if (!b || b.getAttribute('aria-disabled') === 'true') return;
    limparRealce();
    const z = b.dataset.zoom;
    if (z === 'brasil') irPara(casa(), T_BRASIL);
    else irPara(zoomNoPonto(alvoRoda ?? atual, z === 'mais' ? 2 : 0.5, 0.5, 0.5, lim()), T_BOTAO);
  });

  // o ClientRouter troca a página sem recarregar: o ouvinte do documento sai junto com o mapa
  const fim = new AbortController();
  document.addEventListener('astro:before-swap', () => fim.abort(), {
    once: true,
  });
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented || !figura.isConnected) return;
      const ativo = document.activeElement;
      if (!(figura.contains(ativo) || figura.matches(':hover'))) return;
      if (realceId !== null) {
        e.preventDefault();
        limparRealce();
      } else if (!naCasa(viajando && fimViagem ? fimViagem : atual)) {
        e.preventDefault();
        esconderRotulo();
        irPara(casa(), T_BRASIL);
      }
    },
    { signal: fim.signal },
  );

  /* ---------- quadro muda de forma ---------- */

  new ResizeObserver(() => {
    const eraCasa = naCasa(atual);
    medir();
    if (viajando) return;
    const outra = op.reenquadrar?.() ?? null;
    if (outra) {
      aplicar(outra);
      return;
    }
    if (eraCasa) {
      aplicar(casa());
      return;
    }
    const cx = atual.x + atual.w / 2;
    const cy = atual.y + atual.h / 2;
    const h = atual.w / aspecto();
    aplicar(limitar({ x: cx - atual.w / 2, y: cy - h / 2, w: atual.w, h }, lim()));
  }).observe(figura);

  aplicar(casa());

  return {
    caixa: () => atual,
    // de fora, mede de novo: o início muda o layout (legenda) logo antes de pedir o destino
    casa: () => (medir(), casa()),
    aspecto: () => (medir(), aspecto()),
    aplicar,
    viajar(trechos, aoTerminar) {
      mexido = false;
      viajar(trechos, aoTerminar);
    },
    parar,
    marcar(p) {
      pontoAlfinete = p;
      posicionar();
    },
    destacar(m) {
      escolhidoId = m.g;
      limparRealce();
      const d = caminhos.get(m.g);
      if (d) escolhido.setAttribute('d', d);
      else escolhido.removeAttribute('d');
      void focar(m.uf);
    },
    get mexido() {
      return mexido;
    },
    animando: () => viajando,
  };
}
