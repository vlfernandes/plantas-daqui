// Início: CEP, cidade ou localização → município → mapa aproxima, alfinete cai, bioma acende,
// legenda sobe. O estado final é escrito no DOM antes de animar: se a animação falhar ou for
// pulada (reduzir movimento), o conteúdo já está lá. O mapa (zoom, gestos, municípios) é de
// scripts/mapaInterativo.ts; escolher a cidade no mapa passa pelo mesmo caminho do formulário.
import { lembrarBioma } from '../lib/aparelho';
import { slugBioma } from '../lib/biomas';
import { carregarJson } from '../lib/dados';
import { caixaMunicipio, projetar, type Projecao } from '../lib/mapa';
import { ordenarRegiao } from '../lib/regiao';
import { url } from '../lib/rotas';
import { creditoFoto, fotoPequena } from '../lib/rotulos';
import type { Bioma, Municipio, PlantaInicio } from '../lib/tipos';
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
  legenda: { atraso: 1180, dur: 620 },
  linha: { atraso: 1380, passo: 80, dur: 420 },
};
const SAIDA = 'cubic-bezier(0.16, 1, 0.3, 1)';

/* ---------- dados sob demanda (cache entre navegações) ---------- */

const plantas = () => carregarJson<PlantaInicio[]>('dados/plantas-inicio.json');

const movimentoReduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- página ---------- */

function iniciar() {
  const el = document.querySelector<HTMLElement>('[data-inicio]');
  if (!el || el.dataset.pronto) return;
  const raiz: HTMLElement = el;
  raiz.dataset.pronto = '1';
  // O início abre sem bioma; numa navegação do ClientRouter o tingimento anterior pode sobrar.
  delete document.documentElement.dataset.bioma;

  const proj = JSON.parse(raiz.dataset.projecao ?? '{}') as Projecao;
  const biomasUf = JSON.parse(raiz.dataset.ufBiomas ?? '{}') as Record<string, Bioma[]>;

  const form = q<HTMLFormElement>(raiz, '[data-form-lugar]');

  const figura = q<HTMLElement>(raiz, '[data-mapa]');
  const svg = q<SVGSVGElement>(figura, '[data-mapa-svg]');
  const biomas = [...svg.querySelectorAll<SVGPathElement>('.bioma')];
  const marcador = q<HTMLElement>(figura, '[data-marcador]');
  const alfinete = q<SVGSVGElement>(figura, '[data-alfinete]');
  const onda = q<HTMLElement>(figura, '[data-onda]');
  const nomeLugar = q<HTMLElement>(figura, '[data-nome-lugar]');
  const coordenadas = q<HTMLElement>(figura, '[data-coordenadas]');

  const legenda = q<HTMLElement>(raiz, '[data-legenda]');
  const chave = q<HTMLElement>(legenda, '[data-chave]');
  const resultado = q<HTMLElement>(legenda, '[data-resultado]');
  const rLugar = q<HTMLElement>(legenda, '[data-r-lugar]');
  const rBioma = q<HTMLElement>(legenda, '[data-r-bioma]');
  const rBiomaNome = q<HTMLElement>(legenda, '[data-r-bioma-nome]');
  const rTambem = q<HTMLElement>(legenda, '[data-r-tambem]');
  const rPlantas = q<HTMLOListElement>(legenda, '[data-r-plantas]');
  const rVazio = q<HTMLElement>(legenda, '[data-r-vazio]');
  const rVer = q<HTMLAnchorElement>(legenda, '[data-r-ver]');
  const rVerTexto = q<HTMLElement>(legenda, '[data-r-ver-texto]');
  const rFechar = q<HTMLButtonElement>(legenda, '[data-r-fechar]');
  const rotuloMapa = svg.getAttribute('aria-label') ?? '';

  /** Onde a ponta do alfinete fica no quadro (frações), lido do CSS (--pin-x/--pin-y por layout). */
  const pin = (): [number, number] => {
    const s = getComputedStyle(figura);
    const x = parseFloat(s.getPropertyValue('--pin-x'));
    const y = parseFloat(s.getPropertyValue('--pin-y'));
    return [Number.isFinite(x) ? x : 0.5, Number.isFinite(y) ? y : 0.45];
  };

  const controle = ligarFormLugar(form, {
    preaquecer: () => void plantas().catch(() => {}),
    mostrar: (m, atual) => mostrar(m, atual),
  });
  const { dizer } = controle;

  /* ----- mapa ----- */

  let caixaFinal: Caixa | null = null; // caixa do lugar (antes de ajustar ao quadro)
  let pontoFinal: [number, number] | null = null;
  let animacoes: Animation[] = [];
  let tingir = 0;
  let porMapa = false; // a próxima chamada de mostrar() veio de um toque no mapa

  const mapa = ligarMapa(figura, {
    minW: (MENOR_KM / 111.32) * proj.k,
    municipios,
    escolher: (m) => {
      porMapa = true;
      controle.escolher(m);
    },
    // Se o quadro mudar de forma (girar o celular), o lugar continua no alfinete, a não ser que a
    // pessoa já tenha mexido no mapa.
    // a legenda pousa sobre o mapa (no computador, e no celular depois do lugar achado)
    obstaculos: () => [legenda.parentElement ?? legenda],
    // celular: ao entrar num estado o quadro do mapa cresce até quase a tela toda (index.astro)
    aoExplorar: (sim) => {
      raiz.toggleAttribute('data-explorando', sim);
      if (sim && matchMedia('(max-width: 59.99rem)').matches) {
        const topo = figura.getBoundingClientRect().top;
        window.scrollTo({ top: scrollY + topo - 8, behavior: movimentoReduzido() ? 'instant' : 'smooth' });
      }
    },
    situacao: () => ({ achado: svg.dataset.estado === 'achado', celular: matchMedia('(max-width: 59.99rem)').matches }),
    reenquadrar: () =>
      svg.dataset.estado === 'achado' &&
      caixaFinal &&
      pontoFinal &&
      !mapa.mexido &&
      !animacoes.some((a) => a.playState === 'running')
        ? destinoNoQuadro()
        : null,
  });

  function destinoNoQuadro(): Caixa {
    const c = ajustarAspecto(caixaFinal!, mapa.aspecto());
    const [fx, fy] = pin();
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

  /** Mostra o lugar; devolve false se não mostrou (erro ou busca mais nova no caminho). */
  async function mostrar(m: Municipio, atual: () => boolean): Promise<boolean> {
    const doMapa = porMapa;
    porMapa = false;
    const bioma = m.b[0];
    if (!bioma) {
      dizer('Não sabemos o bioma desse município. Tente outro lugar.', 'erro');
      return false;
    }
    const slug = slugBioma(bioma);
    let regiao: PlantaInicio[] | null = null;
    try {
      // confirmadas para a região primeiro (lib/regiao.ts); o total continua sendo todas
      regiao = ordenarRegiao(await plantas(), m.uf, bioma, biomasUf[m.uf]).lista;
    } catch {
      regiao = null;
    }
    if (!atual()) return false;

    // 1. Lê o que está na tela agora (inclusive no meio de uma animação anterior).
    const antes = biomas.map((p) => {
      const s = getComputedStyle(p);
      return { fill: s.fill, opacity: s.opacity };
    });
    const de = mapa.caixa();
    const vinhaDeUmLugar = svg.dataset.estado === 'achado';
    pararTudo();
    lembrarBioma(slug); // a ficha aberta depois se tinge deste bioma, se a planta for de lá

    mapa.encerrarExploracao(); // o quadro volta ao tamanho normal antes das medidas
    // 2. Escreve o estado final.
    // (legenda e estado vêm antes da medida: no celular mudam a altura do quadro do mapa)
    preencherLegenda(m, bioma, slug, regiao);
    svg.dataset.estado = 'achado';
    raiz.dataset.estado = 'achado';
    caixaFinal = lerCaixa(caixaMunicipio(m, proj, RAIO_KM));
    pontoFinal = projetar(m.lon, m.lat, proj);
    let para = destinoNoQuadro(); // mede o quadro já com a legenda e o estado novos
    // (no celular o quadro alto encolhe ao escolher: aí a caixa antiga ficaria larga demais, e vale
    // o enquadramento comum do lugar)
    const mesmoQuadro = Math.abs(de.w / de.h / mapa.aspecto() - 1) < 0.05;
    if (doMapa && mesmoQuadro && de.w < para.w) {
      // escolhida no mapa já aproximado: só leva a cidade ao alfinete, sem afastar
      caixaFinal = { ...de };
      para = destinoNoQuadro();
    }
    for (const p of biomas) p.classList.toggle('ativo', p.dataset.bioma === slug);
    mapa.aplicar(para);
    mapa.marcar(pontoFinal);
    mapa.destacar(m);
    svg.setAttribute('aria-label', `Mapa dos biomas do Brasil, aproximado em ${m.n}-${m.uf}, no bioma ${bioma}`);
    nomeLugar.textContent = `${m.n} · ${m.uf}`;
    marcador.hidden = false;
    coordenadas.textContent = `${formatarCoord(m.lat, 'N', 'S')}  ${formatarCoord(m.lon, 'L', 'O')}`;
    coordenadas.hidden = false;

    const total = regiao?.length ?? 0;
    const outros = m.b.slice(1);
    dizer(
      `${m.n}-${m.uf}: ${bioma}${outros.length ? ` (também ${outros.join(', ')})` : ''}. ` +
        (regiao === null
          ? 'Não conseguimos carregar as plantas agora.'
          : total
            ? total === 1
              ? '1 planta nativa da região, na legenda do mapa.'
              : `${total} plantas nativas da região; as primeiras estão na legenda do mapa.`
            : 'Ainda não há plantas com ficha para esta região.'),
    );

    // No celular, o teclado fecha e o quadro do mapa vem para a tela.
    const toque = matchMedia('(pointer: coarse)').matches;
    if (toque) rBioma.focus({ preventScroll: true });
    const reduzido = movimentoReduzido();
    // O mapa e as primeiras plantas precisam caber na tela para a sequência ser vista: se não
    // cabem, sobe até o mapa.
    const r = figura.getBoundingClientRect();
    const alvo = (rPlantas.children[1] ?? rPlantas.children[0] ?? rVer).getBoundingClientRect();
    if (r.top < 0 || alvo.bottom > innerHeight) {
      window.scrollTo({ top: scrollY + r.top - 8, behavior: reduzido ? 'instant' : 'smooth' });
    }

    if (reduzido) {
      document.documentElement.dataset.bioma = slug;
      return true;
    }

    // 3. Anima do que estava na tela até o estado final. Se o lugar novo está fora do quadro de
    // um lugar anterior, a câmera recua ao Brasil antes de mergulhar.
    const brasil = mapa.casa();
    const [px, py] = pontoFinal;
    const fora = px < de.x || px > de.x + de.w || py < de.y || py > de.y + de.h;
    const recua = vinhaDeUmLugar && fora;
    const trechos = recua
      ? [
          { de, para: brasil, dur: T.volta },
          { de: brasil, para, dur: T.zoom },
        ]
      : [{ de: ajustarAspecto(de, mapa.aspecto(), 0), para, dur: T.zoom }];
    mapa.aplicar(trechos[0].de);
    mapa.viajar(trechos);
    const extra = recua ? T.volta : 0;
    // Celular: cor da página, biomas e legenda animando junto com o zoom derrubavam os quadros
    // (medido num Android). Lá os biomas já entram na cor final e a página acende quando o alfinete encosta.
    const leve = matchMedia('(pointer: coarse)').matches;

    tingir = window.setTimeout(() => {
      if (raiz.isConnected) document.documentElement.dataset.bioma = slug; // a pessoa pode ter saído
    }, extra + (leve ? T.pino.atraso + 350 : T.biomas.atraso));

    biomas.forEach((p, i) => {
      if (leve) return;
      const depois = getComputedStyle(p);
      animar(
        p,
        [
          { fill: antes[i].fill, opacity: antes[i].opacity },
          { fill: depois.fill, opacity: depois.opacity },
        ],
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

    // Legenda sobe do pé do quadro; as linhas entram uma a uma.
    animar(
      legenda.parentElement ?? legenda,
      leve
        ? [
            { opacity: 0, transform: 'translateY(1.5rem)' },
            { opacity: 1, transform: 'none' },
          ]
        : [
            { clipPath: 'inset(100% -2rem 0 -2rem)', transform: 'translateY(1.5rem)' },
            { clipPath: 'inset(-2rem -2rem -2rem -2rem)', transform: 'none' },
          ],
      T.legenda.dur,
      extra + T.legenda.atraso,
    );
    [...rPlantas.children, rVazio, rVer].forEach((el, i) => {
      if ((el as HTMLElement).hidden) return;
      animar(
        el,
        [
          { opacity: 0, transform: 'translateY(0.75rem)' },
          { opacity: 1, transform: 'none' },
        ],
        T.linha.dur,
        extra + T.linha.atraso + i * T.linha.passo,
      );
    });
    return true;
  }

  /** O X da legenda: volta ao começo (chave das cores, sem alfinete), com o mapa onde está. */
  function esquecerLugar() {
    pararTudo();
    caixaFinal = null;
    pontoFinal = null;
    chave.hidden = false;
    resultado.hidden = true;
    delete svg.dataset.estado;
    delete raiz.dataset.estado;
    delete document.documentElement.dataset.bioma;
    for (const p of biomas) p.classList.remove('ativo');
    marcador.hidden = true;
    coordenadas.hidden = true;
    mapa.marcar(null);
    mapa.esquecer();
    svg.setAttribute('aria-label', rotuloMapa);
    dizer('');
    // no celular o foco no campo abriria o teclado
    if (!matchMedia('(pointer: coarse)').matches) form.querySelector<HTMLInputElement>('[data-cep]')?.focus({ preventScroll: true });
  }
  rFechar.addEventListener('click', esquecerLugar);

  function preencherLegenda(m: Municipio, bioma: string, slug: string, regiao: PlantaInicio[] | null) {
    chave.hidden = true;
    resultado.hidden = false;
    rBiomaNome.textContent = bioma;
    rLugar.textContent = `${m.n}-${m.uf}`; // linha própria abaixo do bioma (Legenda.astro)
    const outros = m.b.slice(1);
    rTambem.hidden = outros.length === 0;
    rTambem.textContent = outros.length ? `Também: ${outros.join(', ')}` : '';

    const total = regiao?.length ?? 0;
    rPlantas.replaceChildren(
      ...(regiao ?? []).slice(0, 3).map((p) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = url(`planta/${p.slug}/`);
        if (p.foto) {
          const img = document.createElement('img');
          img.className = 'foto';
          img.src = fotoPequena(p.foto.url);
          img.alt = '';
          img.width = 56;
          img.height = 56;
          img.decoding = 'async';
          a.append(img);
        } else {
          const vazio = document.createElement('span');
          vazio.className = 'foto';
          vazio.setAttribute('aria-hidden', 'true');
          a.append(vazio);
        }
        const nomes = document.createElement('span');
        const popular = document.createElement('span');
        popular.className = 'popular';
        popular.textContent = p.popular;
        const cientifico = document.createElement('span');
        cientifico.className = 'cientifico';
        cientifico.textContent = p.cientifico;
        nomes.append(popular, cientifico);
        if (p.foto) {
          const credito = document.createElement('span');
          credito.className = 'credito';
          credito.textContent = creditoFoto(p.foto);
          nomes.append(credito);
        }
        a.append(nomes);
        li.append(a);
        return li;
      }),
    );
    rVazio.hidden = regiao !== null && total > 0;
    rVazio.textContent =
      regiao === null
        ? 'Não conseguimos carregar as plantas agora. A página da região tenta de novo.'
        : `Ainda não temos fichas de plantas de ${bioma} em ${m.uf}. Na página da região estão as nativas do catálogo.`;
    rVer.href = url(`onde/?m=${m.g}&b=${slug}`);
    rVerTexto.textContent =
      regiao === null || total === 0
        ? 'Ver a região'
        : total === 1
          ? 'Ver a planta'
          : `Ver as ${total} plantas`;
  }
}

document.addEventListener('astro:page-load', iniciar);
