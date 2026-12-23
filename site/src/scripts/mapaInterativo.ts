// Mapa do início com zoom: Brasil → estado → município (components/Mapa.astro).
//
// Gestos
// - Computador: a roda rola a página; Ctrl/⌘ + roda (e a pinça do trackpad, que chega com ctrlKey)
//   aproxima no ponto do cursor. Arrastar move; passar o mouse mostra o nome; clicar num estado
//   aproxima até ele; clicar num município escolhe a cidade.
// - Celular: no Brasil inteiro um dedo rola a página; aproximado (data-perto), um dedo move o mapa,
//   que desliza ao soltar. Dois dedos aproximam e movem (pinça). Tocar num estado aproxima até ele
//   (sem cidade escolhida o quadro cresce, ver index.astro); tocar num município mostra o nome (e
//   aproxima no ponto se ele for pequeno demais) e tocar de novo escolhe.
// - Os municípios só são desenhados com a câmera parada: no meio do zoom travavam o celular.
// - Botões +, − e "Brasil" no canto; trilha "Brasil › Estado" no nível estado; Esc volta um nível.
//
// Toda escrita do viewBox passa por aplicar(): ela também decide o nível (brasil/estado), posiciona o
// alfinete e o rótulo (HTML por cima, em pixels) e o estado dos botões.
import { carregarJson } from '../lib/dados';
import {
  areasLivres,
  arrastar,
  deslize,
  encaixar,
  LIMIAR_ESTADO,
  limiarDoEstado,
  limitar,
  lugarDoAlfinete,
  nivelDaCaixa,
  textosMapa,
  trilhaVisivel,
  velocidadeFinal,
  zoomNoPonto,
  type Amostra,
  type Limites,
  type Retangulo,
  type Volta,
} from '../lib/mapaGestos';
import type { Municipio } from '../lib/tipos';
import { NOME_UF } from '../lib/ufs';
import {
  ajustarAspecto,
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
  /** Elementos de fora que pousam sobre o mapa (legenda ou cartão): os enquadramentos os evitam. */
  obstaculos?: () => Element[];
  /** A pessoa entrou num estado (true) ou voltou ao Brasil / escolheu a cidade (false). */
  aoExplorar?: (sim: boolean) => void;
  /** Layout do celular: o cartão no pé do mapa já diz o estado da cidade, e a trilha não repete. */
  celular?: () => boolean;
};

export type ControleMapa = {
  caixa(): Caixa;
  /** Onde o quadro está na tela agora (px). */
  quadro(): Retangulo;
  /** O Brasil inteiro no quadro (alinhado no topo, como antes do zoom). */
  casa(): Caixa;
  aspecto(): number;
  aplicar(c: Caixa): void;
  viajar(trechos: Trecho[], aoTerminar?: () => void): void;
  parar(): void;
  /** Põe o alfinete no ponto (coordenadas do mapa), com o nome do lugar ao lado; null tira os dois. */
  marcar(ponto: readonly [number, number] | null, nome?: string): void;
  /** Onde a ponta do alfinete fica no quadro (frações): no meio do que sobra entre cartão, botões e trilha. */
  pouso(): [number, number];
  /** Carrega a UF do município e desenha o contorno dele. */
  destacar(m: Municipio): void;
  /** Esquece a cidade escolhida: tira o contorno dela (o alfinete sai com marcar(null)). */
  esquecer(): void;
  /** Sai do modo de explorar (o início chama ao mostrar um lugar). */
  encerrarExploracao(): void;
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
<div class="trilha" role="group" aria-label="Onde o mapa está" data-trilha hidden>
<button type="button" data-voltar>${ICONE('M12.5 4.5 7 10l5.5 5.5')}Brasil</button><span aria-current="location" data-trilha-uf></span>
</div>
<p class="aviso-mapa" role="status" data-aviso></p>
<p class="dica-gesto" aria-hidden="true" data-dica hidden></p>`;
const RETANGULO_FORA = 'M-4000,-4000H4800V4800H-4000Z'; // véu: tudo menos os municípios do foco (evenodd)
const T_ESTADO = 680; // mergulho até um estado
const T_BOTAO = 360;
const T_BRASIL = 560;
const movimentoReduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const distancia = (a: Ponto, b: Ponto) => Math.hypot(a.x - b.x, a.y - b.y);
const MENOR_ALVO = 24; // px: município menor que isso aproxima no primeiro toque
const mac = () => /Mac|iPhone|iPad/.test(navigator.platform);

/** "Uma vez por sessão" (sessionStorage; sem ele, uma vez por página). */
const jaVisto = new Set<string>();
function primeiraVez(chave: string): boolean {
  const k = `plantasdaqui:dica:${chave}`;
  try {
    if (sessionStorage.getItem(k)) return false;
    sessionStorage.setItem(k, '1');
    return true;
  } catch {
    if (jaVisto.has(k)) return false;
    jaVisto.add(k);
    return true;
  }
}

export function ligarMapa(figura: HTMLElement, op: OpcoesMapa): ControleMapa {
  const svg = q<SVGSVGElement>(figura, '[data-mapa-svg]');
  const grupoMunicipios = q<SVGGElement>(svg, '[data-municipios]');
  const veu = q<SVGPathElement>(svg, '[data-veu]');
  const foraDoFoco = q<SVGPathElement>(svg, '[data-fora-do-foco]');
  const realce = q<SVGPathElement>(svg, '[data-realce]');
  const escolhido = q<SVGPathElement>(svg, '[data-escolhido]');
  const estados = [...svg.querySelectorAll<SVGPathElement>('[data-uf]')];
  const marcador = q<HTMLElement>(figura, '[data-marcador]');
  const alfinete = q<SVGSVGElement>(marcador, '[data-alfinete]');
  const nomeLugar = q<HTMLElement>(marcador, '[data-nome-lugar]');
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
  const trilha = q<HTMLElement>(figura, '[data-trilha]');
  const trilhaUf = q<HTMLElement>(figura, '[data-trilha-uf]');

  // o ClientRouter troca a página sem recarregar: ouvintes do documento e observadores saem junto
  const fim = new AbortController();
  document.addEventListener('astro:before-swap', () => fim.abort(), { once: true });

  const caixaBrasil = lerCaixa(svg.getAttribute('viewBox') ?? '0 0 800 800');
  figura.dataset.interativo = '';

  /* ---------- quadro e limites ---------- */

  let tela = { w: 1, h: 1 };
  let cidadeUf: string | null = null; // estado da cidade escolhida
  let casaGuardada: { t: number; c: Caixa } | null = null;
  const medir = () => {
    const r = svg.getBoundingClientRect();
    tela = { w: Math.max(1, r.width), h: Math.max(1, r.height) };
    casaGuardada = null;
  };
  medir();
  const aspecto = () => tela.w / tela.h;
  /** Retângulo de um elemento em px do quadro, com folga de 8 px. */
  const noQuadro = (e: Element): Retangulo => {
    const r = svg.getBoundingClientRect();
    const b = e.getBoundingClientRect();
    return { x: b.left - r.left - 8, y: b.top - r.top - 8, w: b.width + 16, h: b.height + 16 };
  };
  // O Brasil inteiro, fora do que pousa sobre o mapa (legenda ou cartão): numa tela baixa a
  // legenda cobriria o Sul e PR, SC e RS não dariam para clicar. No celular com a cidade escolhida o
  // quadro é alto, o Brasil encosta nos dois lados e os botões cobririam o RN e o Ceará: sai deles também.
  const calcularCasa = () => {
    const base = ajustarAspecto(caixaBrasil, aspecto(), 0);
    const sobre = (op.obstaculos?.() ?? []).map(noQuadro);
    if (!sobre.length) return base;
    const fora = (o: Retangulo[]) => encaixar(caixaBrasil, tela, areasLivres(tela, o), 0.01);
    const livre = fora(sobre);
    if (cidadeUf && op.celular?.()) {
      const semBotoes = fora([...sobre, noQuadro(controles)]);
      if (semBotoes.w > livre.w * 1.001) return semBotoes;
    }
    return livre.w > base.w ? livre : base;
  };
  // medir a legenda força o layout: durante um gesto ou uma viagem basta de vez em quando
  const casa = () => {
    const t = performance.now();
    if (!casaGuardada || t - casaGuardada.t > 250) casaGuardada = { t, c: calcularCasa() };
    return casaGuardada.c;
  };
  // limiar do nível estado: sobe ao entrar num estado grande e volta ao padrão no nível Brasil
  let limiar = LIMIAR_ESTADO;
  const nivel = (c: Caixa) => nivelDaCaixa(c, limiar);

  let regioes: Caixa[] | null = null; // caixas dos estados (getBBox), medidas uma vez
  const lim = (): Limites => {
    regioes ??= estados.map((p) => {
      const b = p.getBBox();
      return { x: b.x, y: b.y, w: b.width, h: b.height };
    });
    return { casa: casa(), minW: op.minW, regioes };
  };
  const naCasa = (c: Caixa) => c.w >= casa().w * 0.995;
  /** O Brasil inteiro estava na tela da última vez que o mapa foi desenhado (o quadro já pode ter mudado). */
  const brasilInteiro = () => !('perto' in figura.dataset);

  let atual: Caixa = casa();
  let mexido = false;

  /* ---------- sobreposições (alfinete, rótulo) ---------- */

  let pontoAlfinete: readonly [number, number] | null = null;
  let ancoraRotulo: [number, number] | null = null;
  let volta: Volta = { esquerda: 0, direita: 0, acima: 0, abaixo: 0 };

  /** Mede o alfinete e o nome do lugar em volta da ponta, com 8 px de respiro (a letra muda com a tela). */
  function medirNome() {
    marcador.dataset.lado = 'direita';
    nomeLugar.style.width = '';
    // nome em duas linhas: a caixa fica do tamanho do texto, não da largura máxima
    const texto = document.createRange();
    texto.selectNodeContents(nomeLugar);
    if (texto.getClientRects().length > 1) nomeLugar.style.width = `${Math.ceil(texto.getBoundingClientRect().width)}px`;
    // medidas de layout, a partir da ponta (a origem do marcador): o alfinete pode estar caindo agora
    const a = getComputedStyle(alfinete);
    volta = {
      esquerda: -parseFloat(a.left) + 8,
      direita: nomeLugar.offsetLeft + nomeLugar.offsetWidth + 8,
      acima: Math.max(parseFloat(a.height), -nomeLugar.offsetTop) + 8,
      abaixo: 20,
    };
  }

  function posicionar() {
    if (pontoAlfinete) {
      const [x, y] = pontoNaTela(atual, pontoAlfinete, tela);
      marcador.style.left = `${x}px`;
      marcador.style.top = `${y}px`;
      // perto da borda direita (litoral, com o Brasil inteiro na tela) o nome passa para a esquerda
      const lado = x + volta.direita > tela.w && x > tela.w / 2 ? 'esquerda' : 'direita';
      if (marcador.dataset.lado !== lado) marcador.dataset.lado = lado;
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
      const teto = trilha.hidden || nivel(atual) !== 'estado' ? 0 : trilha.offsetTop + trilha.offsetHeight;
      rotulo.style.top = `${Math.max(teto + rotulo.offsetHeight + 12, y)}px`;
    }
  }

  function atualizarBotoes() {
    const longe = naCasa(atual);
    const perto = atual.w <= op.minW * 1.01;
    const marcar = (b: Element, sim: boolean) => {
      if (b.getAttribute('aria-disabled') !== String(sim)) b.setAttribute('aria-disabled', String(sim));
    };
    marcar(btnMais, perto);
    marcar(btnMenos, longe);
    marcar(btnBrasil, longe);
    // aproximado, um dedo move o mapa (touch-action em Mapa.astro); no Brasil inteiro, rola a página
    if ('perto' in figura.dataset === longe) figura.toggleAttribute('data-perto', !longe);
  }

  function aplicar(c: Caixa) {
    atual = c;
    svg.setAttribute('viewBox', escreverCaixa(c));
    const n = nivel(c);
    if (n === 'brasil' && !viajando) limiar = LIMIAR_ESTADO; // no meio de uma viagem, só no fim
    if (figura.dataset.nivel !== n) {
      figura.dataset.nivel = n;
      if (n === 'brasil' && !viajando) explorar(false); // afastou com a pinça ou o botão −
    }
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

  // quem espera a câmera parar (desenhar os municípios no meio do zoom trava o celular)
  let aoPousar: (() => void)[] = [];
  function pousar() {
    viajando = false;
    const fila = aoPousar;
    aoPousar = [];
    for (const f of fila) f();
  }
  async function cameraParada() {
    while (viajando) await new Promise<void>((ok) => aoPousar.push(ok));
  }

  function parar() {
    cancelAnimationFrame(quadroViagem);
    cancelAnimationFrame(quadroRoda);
    pousar();
    alvoRoda = null;
  }

  /** Percorre as caixas em sequência com requestAnimationFrame (o viewBox não é animável por CSS). */
  function viajar(trechos: Trecho[], aoTerminar?: () => void) {
    parar();
    if (!trechos.length) return;
    const terminar = () => {
      pousar();
      if (Math.abs(atual.w / atual.h / aspecto() - 1) > 0.01) enquadrar(); // girou o celular no caminho
      if (nivel(atual) === 'brasil') {
        limiar = LIMIAR_ESTADO;
        explorar(false); // chegou ao Brasil pelo botão −
      }
      aoTerminar?.();
    };
    if (movimentoReduzido()) {
      aplicar(trechos[trechos.length - 1].para);
      terminar();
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
        terminar();
      }
    };
    quadroViagem = requestAnimationFrame(passo);
  }

  let explorando = false;
  function explorar(sim: boolean) {
    if (sim === explorando) return;
    explorando = sim;
    op.aoExplorar?.(sim);
    medir(); // o quadro pode ter mudado de altura (celular)
  }

  const mostraTrilha = (uf: string | null) =>
    trilhaVisivel({ foco: uf, cidade: cidadeUf, celular: op.celular?.() ?? false });
  function atualizarTrilha() {
    trilha.hidden = !mostraTrilha(focoUf);
  }

  function voltarAoBrasil() {
    limparRealce();
    explorar(false); // antes de medir a casa: no celular o quadro volta ao tamanho normal
    irPara(casa(), T_BRASIL);
  }

  /** O que sobra do quadro (px) entre os botões, a legenda ou o cartão e, com `uf` em foco, a trilha. */
  function livres(uf: string | null): Retangulo[] {
    const cobertos = [controles, ...(op.obstaculos?.() ?? [])].map(noQuadro);
    // a trilha ainda pode estar escondida (o estado carrega depois): reserva o lugar dela
    if (mostraTrilha(uf)) cobertos.push({ x: 0, y: 0, w: Math.min(260, tela.w * 0.6), h: 12 + 44 + 8 });
    return areasLivres(tela, cobertos);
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
    if (!nomesP) {
      nomesP = op.municipios().then((lista) => new Map(lista.map((m) => [m.g, m])));
      nomesP.catch(() => (nomesP = null)); // falhou: a próxima chamada tenta de novo
    }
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
        avisar(textosMapa(toqueAgora()).falhaMunicipios, 'erro');
      }
      return false;
    }
    clearTimeout(espera);
    if (meu === pedidoFoco) avisar(''); // chegou: falta só a câmera parar para desenhar
    await cameraParada();
    if (meu !== pedidoFoco || !svg.isConnected) return false;
    carregandoUf = null;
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
    atualizarTrilha();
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
    trilhaUf.textContent = NOME_UF[uf] ?? uf;
    atualizarTrilha();
    if (!reduzido) requestAnimationFrame(() => requestAnimationFrame(() => delete grupoMunicipios.dataset.entrando));
    if (escolhidoId !== null && caminhos.has(escolhidoId)) escolhido.setAttribute('d', caminhos.get(escolhidoId)!);
  }

  const estadoEm = (x: number, y: number) => {
    const pt = new DOMPoint(x, y);
    return estados.find((p) => p.isPointInFill(pt));
  };

  /** Depois de um gesto: com o mapa perto, o foco segue o estado sob o centro do quadro. */
  function revisarFoco() {
    if (nivel(atual) !== 'estado') return;
    const cx = atual.x + atual.w / 2;
    const cy = atual.y + atual.h / 2;
    // o estado que a pessoa escolheu (ou que está carregando) segura o foco enquanto o meio dele
    // estiver no quadro: encaixado ao lado da legenda, o centro do quadro pode cair no vizinho
    const segura = focoUf ?? carregandoUf;
    const pSegura = segura ? estados.find((p) => p.dataset.uf === segura) : undefined;
    if (pSegura) {
      const b = pSegura.getBBox();
      const mx = b.x + b.width / 2;
      const my = b.y + b.height / 2;
      if (mx > atual.x && mx < atual.x + atual.w && my > atual.y && my < atual.y + atual.h) return;
    }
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
    explorar(true); // no celular o quadro cresce antes de medir o destino
    const b = p.getBBox();
    const alvo = { x: b.x, y: b.y, w: b.width, h: b.height };
    // o estado cabe na parte do quadro que não está sob a legenda, os botões ou a trilha
    let destino = limitar(encaixar(alvo, tela, livres(uf), 0.04), lim());
    // estado grande (Amazonas): o limiar sobe até o enquadramento dele; se nem assim couber,
    // aproxima no centro do estado até o limiar, para os municípios aparecerem
    const brasil = Math.min(casa().w, casa().h);
    limiar = limiarDoEstado(destino, brasil);
    const menor = Math.min(destino.w, destino.h);
    if (menor > limiar) {
      const f = (limiar * 0.98) / menor;
      const cx = alvo.x + alvo.w / 2;
      const cy = alvo.y + alvo.h / 2;
      destino = limitar({ x: cx - (destino.w * f) / 2, y: cy - (destino.h * f) / 2, w: destino.w * f, h: destino.h * f }, lim());
    }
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
      textosMapa(toqueAgora()).dicaMunicipio,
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

  /** Toque ou clique sem arrastar; `onde` em px do quadro. */
  function tocar(alvo: EventTarget | null, tipo: string, onde?: Ponto) {
    const el = alvo instanceof Element ? alvo : null;
    const muni = el?.closest<SVGPathElement>('[data-id]');
    if (muni && nivel(atual) === 'estado') {
      const id = Number(muni.dataset.id);
      if (tipo !== 'touch' || realceId === id) {
        escolherId(id);
        return;
      }
      // primeiro toque: destaca e mostra o nome; se o município é pequeno demais para o dedo,
      // aproxima no ponto tocado para o segundo toque acertar
      const b = muni.getBoundingClientRect();
      const tam = Math.max(b.width, b.height);
      if (onde && tam < MENOR_ALVO && atual.w > op.minW * 1.01) {
        const fator = Math.min(6, (MENOR_ALVO * 2.5) / Math.max(tam, 4));
        irPara(zoomNoPonto(atual, fator, onde.x / tela.w, onde.y / tela.h, lim()), T_BOTAO);
      }
      realcar(id);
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

  let ultimoTipo = matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse'; // até o primeiro toque ou clique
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
  /** Um dedo movendo o mapa aproximado. */
  let dedo: { id: number; ini: Ponto; c0: Caixa; moveu: boolean; amostras: Amostra[] } | null = null;
  const pegar = (id: number, p: Ponto, moveu: boolean) => {
    dedo = naCasa(atual) ? null : { id, ini: p, c0: atual, moveu, amostras: [] };
  };

  /** Solto em movimento, o mapa desliza e para aos poucos. */
  function deslizar(v: { x: number; y: number }) {
    if (movimentoReduzido() || Math.hypot(v.x, v.y) < 0.15) return revisarFoco();
    const c0 = atual;
    const inicio = performance.now();
    viajando = true;
    fimViagem = null;
    const passo = (agora: number) => {
      if (!svg.isConnected) return;
      const t = Math.max(0, agora - inicio);
      const d = deslize(v, t);
      aplicar(arrastar(c0, d.x / tela.w, d.y / tela.h, lim()));
      if (t < 1100) quadroViagem = requestAnimationFrame(passo);
      else {
        pousar();
        revisarFoco();
      }
    };
    quadroViagem = requestAnimationFrame(passo);
  }

  svg.addEventListener('pointerdown', (e) => {
    ultimoTipo = e.pointerType;
    if (e.pointerType === 'touch') {
      toques.set(e.pointerId, ponto(e));
      if (toques.size === 1) {
        if (!naCasa(atual)) parar(); // o dedo segura o mapa que vinha deslizando
        pegar(e.pointerId, ponto(e), false);
        toqueIni = { id: e.pointerId, p: ponto(e), alvo: e.target };
      } else if (toques.size === 2) {
        parar();
        const [a, b] = [...toques.values()];
        pinca = { c0: atual, a0: a, b0: b };
        pincou = true;
        dedo = null;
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
      } else if (dedo && e.pointerId === dedo.id) {
        const p = ponto(e);
        if (!dedo.moveu) {
          if (distancia(p, dedo.ini) < 8) return;
          dedo.moveu = true;
          dedo.ini = p; // começa daqui: sem o pulo dos 8 px
          toqueIni = null;
          mexido = true;
          limparRealce();
        }
        dedo.amostras.push({ ...p, t: performance.now() });
        if (dedo.amostras.length > 12) dedo.amostras.shift();
        aplicar(arrastar(dedo.c0, (p.x - dedo.ini.x) / tela.w, (p.y - dedo.ini.y) / tela.h, lim()));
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
    if (muni && nivel(atual) === 'estado') {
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
      toques.delete(e.pointerId);
      if (pinca && toques.size < 2) {
        pinca = null;
        const [resto] = toques; // tirou um dedo da pinça: o outro continua movendo o mapa
        if (resto) pegar(resto[0], resto[1], true);
        else revisarFoco();
      } else if (dedo && dedo.id === e.pointerId) {
        const { moveu, amostras } = dedo;
        dedo = null;
        if (moveu) deslizar(cancelado ? { x: 0, y: 0 } : velocidadeFinal(amostras, performance.now()));
      }
      if (!cancelado && toqueIni && toqueIni.id === e.pointerId && !pincou) {
        if (distancia(ponto(e), toqueIni.p) < 10) tocar(toqueIni.alvo, 'touch', toqueIni.p);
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
  function mostrarDica(chave: string, texto: string) {
    if (!primeiraVez(chave)) return;
    dica.textContent = texto;
    dica.hidden = false;
    clearTimeout(temporizadorDica);
    temporizadorDica = window.setTimeout(() => (dica.hidden = true), 2200);
  }

  // Um dedo arrastou sobre o mapa e a página não rolou (arrasto de lado, ou fim da página): a pessoa
  // queria mover o mapa. Rolagem comum da página nunca mostra a dica.
  let arrastoDedo: { x: number; y: number; rolagem: number } | null = null;
  svg.addEventListener(
    'touchstart',
    (e) => {
      const t = e.touches[0];
      arrastoDedo = e.touches.length === 1 && naCasa(atual) ? { x: t.clientX, y: t.clientY, rolagem: scrollY } : null;
    },
    { passive: true },
  );
  svg.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length > 1) arrastoDedo = null;
    },
    { passive: true },
  );
  svg.addEventListener(
    'touchend',
    (e) => {
      const a = arrastoDedo;
      arrastoDedo = null;
      const t = e.changedTouches[0];
      if (!a || !t || e.touches.length) return;
      const andou = Math.hypot(t.clientX - a.x, t.clientY - a.y);
      if (andou > 30 && Math.abs(scrollY - a.rolagem) < 4)
        mostrarDica('toque-estado', 'Toque num estado para aproximar');
    },
    { passive: true },
  );

  /* ---------- roda do mouse e pinça do trackpad ---------- */

  let alvoRoda: Caixa | null = null;

  svg.addEventListener(
    'wheel',
    (e) => {
      // A roda sozinha rola a página; só Ctrl/⌘ + roda (ou a pinça do trackpad) aproxima.
      if (!e.ctrlKey && !e.metaKey) {
        if (e.deltaY) mostrarDica('roda', mac() ? 'Segure ⌘ e role para aproximar' : 'Segure Ctrl e role para aproximar');
        return;
      }
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? tela.h : 1);
      if (!dy) return;
      e.preventDefault(); // sem isso Ctrl + roda dá zoom na página inteira
      // pinça do trackpad manda passos pequenos; o dente da roda, ~100
      const fator = Math.exp(-dy * (Math.abs(dy) < 40 ? 0.01 : 0.0025));
      const base = alvoRoda ?? atual;
      cancelAnimationFrame(quadroViagem);
      pousar();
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
    if (z === 'brasil') voltarAoBrasil();
    else irPara(zoomNoPonto(alvoRoda ?? atual, z === 'mais' ? 2 : 0.5, 0.5, 0.5, lim()), T_BOTAO);
  });

  trilha.querySelector('[data-voltar]')!.addEventListener('click', voltarAoBrasil);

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
        voltarAoBrasil();
      }
    },
    { signal: fim.signal },
  );

  /* ---------- quadro muda de forma ---------- */

  const observador = new ResizeObserver(() => {
    atualizarTrilha(); // girar o celular ou mudar a largura pode trocar o layout
    const eraCasa = brasilInteiro();
    medir();
    if (!viajando) enquadrar(eraCasa);
  });
  function enquadrar(eraCasa = false) {
    if (pontoAlfinete) medirNome();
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
  }
  observador.observe(figura);
  fim.signal.addEventListener('abort', () => observador.disconnect());

  aplicar(casa());

  return {
    caixa: () => atual,
    quadro() {
      const r = svg.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height };
    },
    // de fora, mede de novo: o início muda o layout (legenda) logo antes de pedir o destino
    casa: () => (medir(), casa()),
    aspecto: () => (medir(), aspecto()),
    aplicar,
    viajar(trechos, aoTerminar) {
      mexido = false;
      viajar(trechos, aoTerminar);
    },
    parar,
    marcar(p, nome = '') {
      pontoAlfinete = p;
      marcador.hidden = !p;
      nomeLugar.textContent = nome;
      if (p) medirNome();
      posicionar();
    },
    pouso() {
      medir();
      const p = lugarDoAlfinete(livres(cidadeUf), volta);
      return [p.x / tela.w, p.y / tela.h];
    },
    encerrarExploracao: () => explorar(false),
    esquecer() {
      escolhidoId = null;
      cidadeUf = null;
      escolhido.removeAttribute('d');
      atualizarTrilha();
      // a legenda volta ao pé do mapa e é mais alta que o cartão: o Brasil inteiro sai de baixo dela
      if (brasilInteiro()) {
        medir();
        aplicar(casa());
      }
    },
    destacar(m) {
      escolhidoId = m.g;
      cidadeUf = m.uf;
      atualizarTrilha();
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
