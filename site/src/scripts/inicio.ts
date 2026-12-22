// Início: CEP, cidade ou localização → município → mapa aproxima, alfinete cai, bioma acende,
// legenda sobe. O estado final é escrito no DOM antes de animar: se a animação falhar ou for
// pulada (reduzir movimento), o conteúdo já está lá.
import { slugBioma } from '../lib/biomas';
import { buscarCep, mascararCep } from '../lib/cep';
import { buscarCidades, indexarCidades, rotuloCidade, type IndiceCidades } from '../lib/cidades';
import { coordenadasValidas, municipioMaisProximo } from '../lib/gps';
import { caixaMunicipio, projetar, type Projecao } from '../lib/mapa';
import { plantasDaRegiao } from '../lib/regiao';
import { url } from '../lib/rotas';
import type { Municipio, PlantaInicio } from '../lib/tipos';
import {
  ajustarAspecto,
  escreverCaixa,
  interpolarCaixa,
  lerCaixa,
  posicionar,
  suavizar,
  type Caixa,
} from '../lib/zoom';

const RAIO_KM = 260; // meia largura do quadro final: o município e o entorno do bioma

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

let municipiosP: Promise<Municipio[]> | null = null;
let plantasP: Promise<PlantaInicio[]> | null = null;
let indice: IndiceCidades | null = null;

function baixar<T>(caminho: string): Promise<T> {
  return fetch(url(caminho)).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json() as Promise<T>;
  });
}
function municipios(): Promise<Municipio[]> {
  municipiosP ??= baixar<Municipio[]>('dados/municipios.json').catch((e) => {
    municipiosP = null;
    throw e;
  });
  return municipiosP;
}
function plantas(): Promise<PlantaInicio[]> {
  plantasP ??= baixar<PlantaInicio[]>('dados/plantas-inicio.json').catch((e) => {
    plantasP = null;
    throw e;
  });
  return plantasP;
}

const movimentoReduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function q<T extends Element>(raiz: ParentNode, sel: string): T {
  const el = raiz.querySelector<T>(sel);
  if (!el) throw new Error(`faltou ${sel}`);
  return el;
}

/* ---------- página ---------- */

function iniciar() {
  const el = document.querySelector<HTMLElement>('[data-inicio]');
  if (!el || el.dataset.pronto) return;
  const raiz: HTMLElement = el;
  raiz.dataset.pronto = '1';
  // O início abre sem bioma; numa navegação do ClientRouter o tingimento anterior pode sobrar.
  delete document.documentElement.dataset.bioma;

  const proj = JSON.parse(raiz.dataset.projecao ?? '{}') as Projecao;

  const form = q<HTMLFormElement>(raiz, '[data-form-lugar]');
  const cep = q<HTMLInputElement>(form, '[data-cep]');
  const enviarTexto = q<HTMLElement>(form, '[data-enviar-texto]');
  const alternativas = q<HTMLElement>(form, '[data-alternativas]');
  const abrirCidade = q<HTMLButtonElement>(form, '[data-abrir-cidade]');
  const btnGps = q<HTMLButtonElement>(form, '[data-gps]');
  const blocoCidade = q<HTMLElement>(form, '[data-bloco-cidade]');
  const cidade = q<HTMLInputElement>(form, '[data-cidade]');
  const opcoes = q<HTMLUListElement>(form, '[data-opcoes]');
  const confirmacao = q<HTMLElement>(form, '[data-confirmacao]');
  const confirmacaoTexto = q<HTMLElement>(form, '[data-confirmacao-texto]');
  const trocar = q<HTMLButtonElement>(form, '[data-trocar]');
  const estado = q<HTMLElement>(form, '[data-estado-texto]');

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
  const rTambem = q<HTMLElement>(legenda, '[data-r-tambem]');
  const rPlantas = q<HTMLOListElement>(legenda, '[data-r-plantas]');
  const rVazio = q<HTMLElement>(legenda, '[data-r-vazio]');
  const rVer = q<HTMLAnchorElement>(legenda, '[data-r-ver]');
  const rVerTexto = q<HTMLElement>(legenda, '[data-r-ver-texto]');

  const caixaBrasil = lerCaixa(svg.getAttribute('viewBox') ?? '0 0 800 800');
  /** Onde a ponta do alfinete fica no quadro (frações), lido do CSS (--pin-x/--pin-y por layout). */
  const pin = (): [number, number] => {
    const s = getComputedStyle(figura);
    const x = parseFloat(s.getPropertyValue('--pin-x'));
    const y = parseFloat(s.getPropertyValue('--pin-y'));
    return [Number.isFinite(x) ? x : 0.5, Number.isFinite(y) ? y : 0.45];
  };

  alternativas.hidden = false;
  if (!('geolocation' in navigator)) btnGps.hidden = true;

  /* ----- mensagens ----- */

  function dizer(texto: string, tipo: 'info' | 'erro' = 'info') {
    estado.textContent = texto;
    estado.dataset.tipo = tipo;
  }
  function ocupado(sim: boolean) {
    form.setAttribute('aria-busy', String(sim));
    enviarTexto.textContent = sim ? 'Procurando…' : 'Ver plantas';
  }

  // Baixa os dados na primeira interação: quando a pessoa terminar de digitar, já chegaram.
  const preaquecer = () => {
    municipios().catch(() => {});
    plantas().catch(() => {});
  };
  form.addEventListener('focusin', preaquecer, { once: true });
  form.addEventListener('pointerdown', preaquecer, { once: true });

  /* ----- CEP ----- */

  cep.addEventListener('input', () => {
    const v = mascararCep(cep.value);
    if (v !== cep.value) cep.value = v;
    cep.removeAttribute('aria-invalid');
  });

  let pedido = 0; // só a última busca vale

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const meu = ++pedido;
    confirmacao.hidden = true;
    const r0 = mascararCep(cep.value);
    if (r0.replace(/\D/g, '').length !== 8) {
      cep.setAttribute('aria-invalid', 'true');
      dizer('O CEP tem 8 números. Confira e tente de novo.', 'erro');
      cep.focus();
      return;
    }
    ocupado(true);
    dizer('Procurando o CEP…');
    const [r, lista] = await Promise.all([buscarCep(r0), municipios().catch(() => null)]);
    if (meu !== pedido) return;
    ocupado(false);
    if (!r.ok) {
      if (r.motivo === 'formato') {
        cep.setAttribute('aria-invalid', 'true');
        dizer('O CEP tem 8 números. Confira e tente de novo.', 'erro');
      } else if (r.motivo === 'inexistente') {
        cep.setAttribute('aria-invalid', 'true');
        dizer('Não encontramos esse CEP. Confira os números ou busque pela cidade.', 'erro');
      } else {
        dizer('Não conseguimos consultar o CEP agora. Busque pela cidade aqui embaixo.', 'erro');
        mostrarCidade(true);
      }
      return;
    }
    if (!lista) {
      dizer('Não conseguimos carregar a lista de municípios. Confira a conexão e tente de novo.', 'erro');
      return;
    }
    const m = lista.find((x) => x.g === r.geocodigo);
    if (!m) {
      dizer('Esse CEP é de um município que não está no nosso mapa. Busque pela cidade.', 'erro');
      mostrarCidade(true);
      return;
    }
    await mostrar(m, meu);
  });

  /* ----- cidade (combobox) ----- */

  let achadas: Municipio[] = [];
  let ativa = -1;

  function mostrarCidade(abrir: boolean, focar = false) {
    blocoCidade.hidden = !abrir;
    abrirCidade.setAttribute('aria-expanded', String(abrir));
    if (abrir) {
      municipios().catch(() => {});
      if (focar) cidade.focus();
    } else {
      fecharOpcoes();
    }
  }
  abrirCidade.addEventListener('click', () => {
    const abrir = Boolean(blocoCidade.hidden);
    mostrarCidade(abrir, abrir);
  });

  function fecharOpcoes() {
    opcoes.hidden = true;
    cidade.setAttribute('aria-expanded', 'false');
    cidade.removeAttribute('aria-activedescendant');
    ativa = -1;
  }
  function marcarAtiva(i: number) {
    ativa = i;
    [...opcoes.children].forEach((li, j) => li.setAttribute('aria-selected', String(j === i)));
    if (i >= 0) {
      const li = opcoes.children[i] as HTMLElement;
      cidade.setAttribute('aria-activedescendant', li.id);
      li.scrollIntoView({ block: 'nearest' });
    } else {
      cidade.removeAttribute('aria-activedescendant');
    }
  }
  function desenharOpcoes() {
    opcoes.replaceChildren(
      ...achadas.map((m, i) => {
        const li = document.createElement('li');
        li.id = `cidade-op-${i}`;
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', 'false');
        const nome = document.createElement('span');
        nome.textContent = m.n;
        const uf = document.createElement('span');
        uf.className = 'uf';
        uf.textContent = m.uf;
        uf.setAttribute('aria-hidden', 'true');
        const sr = document.createElement('span');
        sr.className = 'visualmente-oculto';
        sr.textContent = ` – ${m.uf}`;
        li.append(nome, sr, uf);
        // pointerdown + preventDefault: o campo não perde o foco antes do clique
        li.addEventListener('pointerdown', (e) => e.preventDefault());
        li.addEventListener('click', () => escolher(i));
        return li;
      }),
    );
    const aberta = achadas.length > 0;
    opcoes.hidden = !aberta;
    cidade.setAttribute('aria-expanded', String(aberta));
    ativa = -1;
    cidade.removeAttribute('aria-activedescendant');
  }

  let digitacao = 0;
  cidade.addEventListener('input', async () => {
    const meu = ++digitacao;
    const texto = cidade.value;
    if (!texto.trim()) {
      achadas = [];
      desenharOpcoes();
      return;
    }
    let lista: Municipio[];
    try {
      lista = await municipios();
    } catch {
      if (meu === digitacao) dizer('Não conseguimos carregar a lista de municípios. Confira a conexão.', 'erro');
      return;
    }
    if (meu !== digitacao) return;
    indice ??= indexarCidades(lista);
    achadas = buscarCidades(indice, texto, 8);
    desenharOpcoes();
    if (achadas.length === 0) dizer(`Nenhum município começa com “${texto.trim()}”.`);
    else if (estado.dataset.tipo !== 'erro') dizer('');
  });

  cidade.addEventListener('keydown', (e) => {
    const n = achadas.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!n) return;
      e.preventDefault();
      if (opcoes.hidden) {
        opcoes.hidden = false;
        cidade.setAttribute('aria-expanded', 'true');
      }
      const passo = e.key === 'ArrowDown' ? 1 : -1;
      marcarAtiva(ativa < 0 ? (passo > 0 ? 0 : n - 1) : (ativa + passo + n) % n);
    } else if (e.key === 'Enter') {
      e.preventDefault(); // nunca envia o formulário do CEP
      if (n && !opcoes.hidden) escolher(ativa >= 0 ? ativa : 0);
    } else if (e.key === 'Escape') {
      if (!opcoes.hidden) {
        e.preventDefault();
        fecharOpcoes();
      } else if (cidade.value) {
        e.preventDefault();
        cidade.value = '';
      }
    }
  });
  cidade.addEventListener('blur', () => fecharOpcoes());

  function escolher(i: number) {
    const m = achadas[i];
    if (!m) return;
    cidade.value = rotuloCidade(m);
    cep.value = ''; // o CEP antigo não descreve mais o lugar mostrado
    cep.removeAttribute('aria-invalid');
    fecharOpcoes();
    confirmacao.hidden = true;
    void mostrar(m, ++pedido);
  }

  /* ----- localização ----- */

  btnGps.addEventListener('click', () => {
    if (!('geolocation' in navigator)) {
      dizer('Este navegador não informa a localização. Use o CEP ou busque pela cidade.', 'erro');
      return;
    }
    const meu = ++pedido;
    confirmacao.hidden = true;
    dizer('Procurando sua localização…');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        if (meu !== pedido) return;
        const { latitude, longitude } = pos.coords;
        if (!coordenadasValidas(latitude, longitude)) {
          dizer('Não deu para achar sua localização agora. Use o CEP ou busque pela cidade.', 'erro');
          return;
        }
        let lista: Municipio[];
        try {
          lista = await municipios();
        } catch {
          dizer('Não conseguimos carregar a lista de municípios. Confira a conexão e tente de novo.', 'erro');
          return;
        }
        if (meu !== pedido) return;
        const m = municipioMaisProximo(latitude, longitude, lista);
        // mais de ~1,5° do centro do município mais próximo: provavelmente fora do Brasil
        const k = Math.cos((latitude * Math.PI) / 180);
        if (Math.hypot(m.lat - latitude, (m.lon - longitude) * k) > 1.5) {
          dizer('Sua localização parece estar fora do Brasil. Use o CEP ou busque pela cidade.', 'erro');
          return;
        }
        cep.value = '';
        // a confirmação só aparece se o lugar foi mesmo mostrado
        if (await mostrar(m, meu)) {
          confirmacaoTexto.textContent = `Parece que você está em ${m.n}-${m.uf}.`;
          confirmacao.hidden = false;
        }
      },
      (err) => {
        if (meu !== pedido) return;
        dizer(
          err.code === err.PERMISSION_DENIED
            ? 'Sem permissão para usar a localização. Tudo bem: use o CEP ou busque pela cidade.'
            : 'Não deu para achar sua localização agora. Use o CEP ou busque pela cidade.',
          'erro',
        );
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 10 * 60 * 1000 },
    );
  });
  trocar.addEventListener('click', () => {
    confirmacao.hidden = true;
    mostrarCidade(true, true);
  });

  /* ----- mapa ----- */

  let caixaFinal: Caixa | null = null; // caixa do lugar (antes de ajustar ao quadro)
  let pontoFinal: [number, number] | null = null;
  let quadro = 0; // requestAnimationFrame em curso
  let animacoes: Animation[] = [];
  let tingir = 0;

  const aspecto = () => {
    const r = svg.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? r.width / r.height : 1;
  };
  const caixaAtual = (): Caixa => lerCaixa(svg.getAttribute('viewBox') ?? escreverCaixa(caixaBrasil));
  // o SVG usa xMidYMin: sem lugar, o Brasil fica no alto e a legenda ocupa o pé
  const brasilNoQuadro = () => ajustarAspecto(caixaBrasil, aspecto(), 0);
  function destinoNoQuadro(): Caixa {
    const c = ajustarAspecto(caixaFinal!, aspecto());
    const [fx, fy] = pin();
    return posicionar(c, pontoFinal!, fx, fy);
  }

  function pararTudo() {
    cancelAnimationFrame(quadro);
    clearTimeout(tingir);
    for (const a of animacoes) a.cancel();
    animacoes = [];
  }

  function animar(el: Element, quadros: Keyframe[], dur: number, atraso: number, easing = SAIDA) {
    const a = el.animate(quadros, { duration: dur, delay: atraso, easing, fill: 'backwards' });
    animacoes.push(a);
    return a;
  }

  /** Percorre as caixas em sequência com requestAnimationFrame (o viewBox não é animável por CSS). */
  function viajar(trechos: { de: Caixa; para: Caixa; dur: number }[]) {
    let i = 0;
    let inicio = performance.now();
    const passo = (agora: number) => {
      if (!svg.isConnected) return;
      const t = trechos[i];
      const u = Math.min(1, (agora - inicio) / t.dur);
      svg.setAttribute('viewBox', escreverCaixa(interpolarCaixa(t.de, t.para, suavizar(u))));
      if (u < 1) {
        quadro = requestAnimationFrame(passo);
      } else if (++i < trechos.length) {
        inicio = agora;
        quadro = requestAnimationFrame(passo);
      }
    };
    quadro = requestAnimationFrame(passo);
  }

  function formatarCoord(v: number, pos: string, neg: string) {
    return `${Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}° ${v < 0 ? neg : pos}`;
  }

  /** Mostra o lugar; devolve false se não mostrou (erro ou busca mais nova no caminho). */
  async function mostrar(m: Municipio, meu: number): Promise<boolean> {
    const bioma = m.b[0];
    if (!bioma) {
      dizer('Não sabemos o bioma desse município. Tente outro lugar.', 'erro');
      return false;
    }
    const slug = slugBioma(bioma);
    let regiao: PlantaInicio[] | null = null;
    try {
      regiao = plantasDaRegiao(await plantas(), m.uf, bioma);
    } catch {
      regiao = null;
    }
    if (meu !== pedido) return false;

    // 1. Lê o que está na tela agora (inclusive no meio de uma animação anterior).
    const antes = biomas.map((p) => {
      const s = getComputedStyle(p);
      return { fill: s.fill, opacity: s.opacity };
    });
    const de = caixaAtual();
    const vinhaDeUmLugar = svg.dataset.estado === 'achado';
    pararTudo();

    // 2. Escreve o estado final.
    // (legenda e estado vêm antes da medida: no celular mudam a altura do quadro do mapa)
    preencherLegenda(m, bioma, slug, regiao);
    svg.dataset.estado = 'achado';
    raiz.dataset.estado = 'achado';
    caixaFinal = lerCaixa(caixaMunicipio(m, proj, RAIO_KM));
    pontoFinal = projetar(m.lon, m.lat, proj);
    const para = destinoNoQuadro(); // mede o quadro já com a legenda e o estado novos
    for (const p of biomas) p.classList.toggle('ativo', p.dataset.bioma === slug);
    svg.setAttribute('viewBox', escreverCaixa(para));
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
    // Mapa e legenda precisam caber na tela para a sequência ser vista: se não cabem, sobe até o mapa.
    const r = figura.getBoundingClientRect();
    const pe = legenda.getBoundingClientRect();
    if (r.top < 0 || pe.bottom > innerHeight) {
      window.scrollTo({ top: scrollY + r.top - 8, behavior: reduzido ? 'instant' : 'smooth' });
    }

    if (reduzido) {
      document.documentElement.dataset.bioma = slug;
      return true;
    }

    // 3. Anima do que estava na tela até o estado final.
    const brasil = brasilNoQuadro();
    const trechos = vinhaDeUmLugar
      ? [
          { de, para: brasil, dur: T.volta },
          { de: brasil, para, dur: T.zoom },
        ]
      : [{ de: ajustarAspecto(de, aspecto(), 0), para, dur: T.zoom }];
    svg.setAttribute('viewBox', escreverCaixa(trechos[0].de));
    viajar(trechos);
    const extra = vinhaDeUmLugar ? T.volta : 0;

    tingir = window.setTimeout(() => {
      if (raiz.isConnected) document.documentElement.dataset.bioma = slug; // a pessoa pode ter saído
    }, extra + T.biomas.atraso);

    biomas.forEach((p, i) => {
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
      [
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

  function preencherLegenda(m: Municipio, bioma: string, slug: string, regiao: PlantaInicio[] | null) {
    chave.hidden = true;
    resultado.hidden = false;
    rLugar.textContent = `${m.n} – ${m.uf}`;
    rBioma.textContent = bioma;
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
          img.src = p.foto.replace(/\/medium\.(jpe?g|png)$/i, '/small.$1');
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
        a.append(nomes);
        li.append(a);
        return li;
      }),
    );
    rVazio.hidden = regiao !== null && total > 0;
    rVazio.textContent =
      regiao === null
        ? 'Não conseguimos carregar as plantas agora. A página da região tenta de novo.'
        : `Ainda não há plantas com ficha completa para ${bioma} em ${m.uf}. A página da região mostra o que já existe no catálogo.`;
    rVer.href = url(`onde/?m=${m.g}&b=${slug}`);
    rVerTexto.textContent =
      regiao === null || total === 0
        ? 'Ver a região'
        : total === 1
          ? 'Ver a planta'
          : `Ver as ${total} plantas`;
  }

  // Se o quadro mudar de forma (girar o celular), o lugar continua centrado no alfinete.
  new ResizeObserver(() => {
    if (svg.dataset.estado !== 'achado' || !caixaFinal || !pontoFinal) return;
    if (animacoes.some((a) => a.playState === 'running')) return;
    svg.setAttribute('viewBox', escreverCaixa(destinoNoQuadro()));
  }).observe(figura);
}

document.addEventListener('astro:page-load', iniciar);
