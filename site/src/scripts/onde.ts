// /onde/: município (?m=) + bioma (?b=) → curadas do estado + bioma, com camadas (?f=).
// Também aceita ?cep= (formulário do início sem JS): resolve aqui e troca a URL por ?m=&b=.
import { favoritos, lembrarBioma, vistos } from '../lib/aparelho';
import { slugBioma } from '../lib/biomas';
import { FAIXAS_LARGURA, LARGURA_MIN_CALCADA_M, metros } from '../lib/calcada';
import { carregarJson } from '../lib/dados';
import { lembrarCidade } from '../lib/lugarLembrado';
import {
  BOOLEANAS,
  camadasLigadas,
  contar,
  escreverFiltro,
  filtrar,
  lerFiltro,
  LARGURAS,
  type Camadas,
  type EstadoFiltro,
  type Porte,
} from '../lib/filtros';
import { itensCidade } from '../lib/imagem';
import { biomaEscolhido, ordenarRegiao } from '../lib/regiao';
import { url } from '../lib/rotas';
import type { Bioma, Municipio, PlantaResumo } from '../lib/tipos';
import { abrirImagem, imagemCidade } from './imagem';
import { preencherLinha } from './linhaPlanta';
import { marcarSaida, reporPosicao } from '../lib/voltar';
import { ligarFormLugar, municipios, q } from './lugar';

const curadas = () => carregarJson<PlantaResumo[]>('dados/curadas.json');

const plantas = (n: number) => (n === 1 ? '1 planta' : `${n} plantas`);

function iniciar() {
  const el = document.querySelector<HTMLElement>('[data-onde]');
  if (!el || el.dataset.pronto) return;
  const raiz: HTMLElement = el;
  raiz.dataset.pronto = '1';

  const estados = [...raiz.querySelectorAll<HTMLElement>('[data-e]')];
  const slTitulo = q<HTMLElement>(raiz, '[data-sl-titulo]');
  const slTexto = q<HTMLElement>(raiz, '[data-sl-texto]');
  const form = q<HTMLFormElement>(raiz, '[data-form-lugar]');
  const tentar = q<HTMLButtonElement>(raiz, '[data-tentar]');

  const rTitulo = q<HTMLElement>(raiz, '[data-r-titulo]');
  const rBioma = q<HTMLElement>(raiz, '[data-r-bioma]');
  const rLugar = q<HTMLElement>(raiz, '[data-r-lugar]');
  const rTotal = q<HTMLElement>(raiz, '[data-r-total]');
  const abas = q<HTMLElement>(raiz, '[data-r-abas]');
  const painel = q<HTMLElement>(raiz, '[data-r-painel]');
  const lateral = q<HTMLElement>(raiz, '.lateral');
  const contagem = q<HTMLElement>(raiz, '[data-r-contagem]');
  const lista = q<HTMLOListElement>(raiz, '[data-r-lista]');
  const listaOutras = q<HTMLOListElement>(raiz, '[data-r-lista-outras]');
  const divisor = q<HTMLElement>(raiz, '[data-r-divisor]');
  const quadroLista = q<HTMLElement>(raiz, '.lista-quadro');
  const biomasUf = JSON.parse(raiz.dataset.ufBiomas ?? '{}') as Record<string, Bioma[]>;
  const vazioRegiao = q<HTMLElement>(raiz, '[data-r-vazio-regiao]');
  const vazioRegiaoTexto = q<HTMLElement>(raiz, '[data-r-vazio-regiao-texto]');
  const vazioRegiaoSaidas = q<HTMLUListElement>(raiz, '[data-r-vazio-regiao-saidas]');
  const vazioCamadas = q<HTMLElement>(raiz, '[data-r-vazio-camadas]');
  const vazioCamadasTexto = q<HTMLElement>(raiz, '[data-r-vazio-camadas-texto]');
  const limparVazio = q<HTMLButtonElement>(raiz, '[data-r-limpar]');
  const catalogo = q<HTMLAnchorElement>(raiz, '[data-r-catalogo]');
  const mudas = [...raiz.querySelectorAll<HTMLAnchorElement>('[data-r-mudas], [data-r-mudas-topo]')];
  const catalogo2 = q<HTMLAnchorElement>(raiz, '[data-r-catalogo-2]');

  const fazerImagem = q<HTMLButtonElement>(raiz, '[data-r-imagem]');

  const detalhes = q<HTMLDetailsElement>(raiz, '[data-camadas]');
  const formCamadas = q<HTMLFormElement>(raiz, '[data-form-camadas]');
  const ligadasEl = q<HTMLElement>(raiz, '[data-c-ligadas]');
  const calcadaTexto = q<HTMLElement>(raiz, '[data-c-calcada]');
  const desligarCalcada = q<HTMLButtonElement>(raiz, '[data-c-desligar-calcada]');
  const limpar = q<HTMLButtonElement>(raiz, '[data-c-limpar]');
  const verLista = q<HTMLButtonElement>(raiz, '[data-c-ver]');
  const contadores = [...formCamadas.querySelectorAll<HTMLElement>('[data-n]')];

  const tpl = document.querySelector<HTMLTemplateElement>('template[data-tpl-linha]');
  if (!tpl) throw new Error('faltou template[data-tpl-linha]');
  const modelo = tpl.content.firstElementChild as HTMLLIElement;

  // Camadas abertas por padrão só na tela larga (no celular a lista vem primeiro).
  detalhes.open = matchMedia('(min-width: 60rem)').matches;

  const params = new URLSearchParams(location.search);
  let filtro: EstadoFiltro = lerFiltro(params.get('f'));
  let municipio: Municipio | null = null;
  let bioma: Bioma | null = null;
  let todas: PlantaResumo[] = [];
  let regiao: PlantaResumo[] = [];
  let reposta = false; // a rolagem de quem voltou da ficha só se repõe na primeira vez
  let confirmadas = new Set<string>(); // slugs confirmados para a região (estado e bioma juntos)

  function mostrarEstado(nome: string) {
    for (const s of estados) s.hidden = s.dataset.e !== nome;
  }

  function semLugar(texto?: string, titulo = 'Onde você mora?') {
    slTitulo.textContent = titulo;
    slTexto.textContent = texto ?? 'Diga o seu CEP para ver as plantas nativas do seu bioma.';
    mostrarEstado('sem-lugar');
    document.title = 'Plantas da sua região · Plantas Daqui';
    delete document.documentElement.dataset.bioma;
  }

  const lugar = ligarFormLugar(form, {
    preaquecer: () => void curadas().catch(() => {}),
    mostrar: async (m, atual) => {
      if (!atual()) return false;
      await abrir(m, null, true);
      return true;
    },
  });

  /* ---------- URL ---------- */

  function escreverUrl() {
    if (!municipio || !bioma) return;
    const p = new URLSearchParams();
    p.set('m', String(municipio.g));
    p.set('b', slugBioma(bioma));
    const f = escreverFiltro(filtro);
    if (f) p.set('f', f);
    // vírgulas legíveis na barra de endereço
    const busca = p.toString().replace(/%2C/gi, ',');
    history.replaceState(history.state, '', `${location.pathname}?${busca}`);
  }

  /* ---------- entrada ---------- */

  async function comecar() {
    const g = Number(params.get('m'));
    const cep = params.get('cep');
    if (Number.isInteger(g) && g > 0) {
      mostrarEstado('carregando');
      let lista: Municipio[];
      try {
        lista = await municipios();
      } catch {
        mostrarEstado('erro');
        return;
      }
      const m = lista.find((x) => x.g === g);
      if (!m) {
        semLugar('Não encontramos esse município no nosso mapa. Diga o seu CEP para recomeçar.', 'Lugar não encontrado');
        return;
      }
      await abrir(m, params.get('b'));
    } else if (cep) {
      semLugar('Procurando o seu CEP…', 'Plantas da sua região');
      await lugar.enviarCep(cep);
      // não deu: o motivo está no formulário; o texto de cima volta a pedir o lugar
      if (!municipio) semLugar('Não deu para abrir esse CEP. Confira os números abaixo ou busque pela cidade.');
    } else {
      semLugar();
    }
  }

  async function abrir(m: Municipio, slugPedido: string | null, focar = false) {
    const b = biomaEscolhido(m.b, slugPedido);
    if (!b) {
      semLugar(`Não sabemos o bioma de ${m.n}-${m.uf}. Tente outro CEP.`, 'Bioma desconhecido');
      return;
    }
    if (todas.length === 0) mostrarEstado('carregando');
    try {
      todas = await curadas();
    } catch {
      municipio = m;
      bioma = b;
      mostrarEstado('erro');
      return;
    }
    municipio = m;
    bioma = b;
    lembrarCidade(m); // o início abre nela
    desenharAbas();
    escreverFormCamadas();
    desenhar();
    mostrarEstado('regiao');
    escreverUrl();
    if (focar) rTitulo.focus();
    else if (!reposta) reporPosicao(quadroLista);
    reposta = true;
  }

  tentar.addEventListener('click', () => {
    if (municipio) void abrir(municipio, bioma && slugBioma(bioma));
    else void comecar();
  });

  /* ---------- abas de bioma ---------- */

  function desenharAbas() {
    const m = municipio!;
    if (m.b.length < 2) {
      abas.hidden = true;
      abas.replaceChildren();
      painel.removeAttribute('role');
      painel.removeAttribute('aria-labelledby');
      return;
    }
    abas.hidden = false;
    painel.setAttribute('role', 'tabpanel');
    abas.replaceChildren(
      ...m.b.map((b, i) => {
        const slug = slugBioma(b);
        const aba = document.createElement('button');
        aba.type = 'button';
        aba.id = `aba-${slug}`;
        aba.setAttribute('role', 'tab');
        aba.setAttribute('aria-controls', painel.id);
        aba.dataset.bioma = slug;
        const amostra = document.createElement('span');
        amostra.className = 'amostra';
        amostra.setAttribute('aria-hidden', 'true');
        const nome = document.createElement('span');
        nome.textContent = b;
        aba.append(amostra, nome);
        if (i === 0) {
          const pred = document.createElement('span');
          pred.className = 'predominante';
          pred.textContent = 'predominante';
          aba.append(pred);
        }
        aba.addEventListener('click', () => escolherBioma(b));
        return aba;
      }),
    );
    marcarAbas();
  }

  function marcarAbas() {
    for (const aba of abas.querySelectorAll<HTMLButtonElement>('[role="tab"]')) {
      const sel = aba.dataset.bioma === slugBioma(bioma!);
      aba.setAttribute('aria-selected', String(sel));
      aba.tabIndex = sel ? 0 : -1;
      if (sel) painel.setAttribute('aria-labelledby', aba.id);
    }
  }

  function escolherBioma(b: Bioma, focar = false) {
    bioma = b;
    marcarAbas();
    desenhar();
    escreverUrl();
    if (focar) abas.querySelector<HTMLElement>(`#aba-${slugBioma(b)}`)?.focus();
  }

  abas.addEventListener('keydown', (e) => {
    const m = municipio;
    if (!m || !bioma) return;
    const i = m.b.indexOf(bioma);
    const n = m.b.length;
    let j: number;
    if (e.key === 'ArrowRight') j = (i + 1) % n;
    else if (e.key === 'ArrowLeft') j = (i - 1 + n) % n;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = n - 1;
    else return;
    e.preventDefault();
    escolherBioma(m.b[j], true);
  });

  /* ---------- camadas ---------- */

  function lerFormCamadas(): EstadoFiltro {
    const fd = new FormData(formCamadas);
    const c: Camadas = {};
    const tipo = fd.get('tipo');
    if (tipo) c.tipo = String(tipo);
    const flor = Number(fd.get('flor'));
    if (flor) c.flor = flor;
    const porte = fd.get('porte');
    if (porte) c.porte = porte as Porte;
    const luz = fd.get('luz');
    if (luz) c.luz = String(luz);
    const vaso = fd.get('vaso');
    if (vaso) c.vaso = vaso === 'vaso';
    for (const k of BOOLEANAS) if (fd.get(k)) c[k] = true;
    const fioV = fd.get('fio');
    const fio = fioV ? fioV === 'sim' : undefined;
    const largV = fd.get('largura');
    const largura = largV && LARGURAS.includes(Number(largV)) ? Number(largV) : undefined;
    if (fio !== undefined && largura !== undefined) c.calcada = { temFio: fio, largura };
    return { camadas: c, fio, largura };
  }

  function escreverFormCamadas() {
    const c = filtro.camadas;
    formCamadas.querySelector<HTMLSelectElement>('select[name="flor"]')!.value = c.flor ? String(c.flor) : '';
    const valores: Record<string, string> = {
      tipo: c.tipo ?? '',
      porte: c.porte ?? '',
      luz: c.luz ?? '',
      vaso: c.vaso === undefined ? '' : c.vaso ? 'vaso' : 'chao',
      fio: filtro.fio === undefined ? '' : filtro.fio ? 'sim' : 'nao',
      largura: filtro.largura === undefined ? '' : String(filtro.largura),
    };
    for (const input of formCamadas.querySelectorAll<HTMLInputElement>('input')) {
      if (input.type === 'checkbox') input.checked = Boolean(c[input.name as keyof Camadas]);
      else input.checked = (valores[input.name] ?? '') === input.value;
    }
  }

  formCamadas.addEventListener('change', () => {
    filtro = lerFormCamadas();
    desenhar();
    escreverUrl();
  });

  // No celular a lista está abaixo dos filtros: fecha o painel e mostra o que ficou.
  verLista.addEventListener('click', () => {
    detalhes.open = false;
    contagem.focus({ preventScroll: true });
    detalhes.scrollIntoView({ block: 'start', behavior: 'instant' });
  });

  function limparCamadas(focoEm?: HTMLElement) {
    filtro = { camadas: {} };
    escreverFormCamadas();
    desenhar();
    escreverUrl();
    focoEm?.focus();
  }
  limpar.addEventListener('click', () => {
    if (limpar.getAttribute('aria-disabled') === 'true') return;
    limparCamadas();
  });
  limparVazio.addEventListener('click', () => limparCamadas(rTitulo));
  desligarCalcada.addEventListener('click', () => {
    const { calcada: _fora, ...resto } = filtro.camadas;
    filtro = { camadas: resto };
    escreverFormCamadas();
    desenhar();
    escreverUrl();
    formCamadas.querySelector<HTMLInputElement>('input[name="fio"]')?.focus();
  });

  function contarOpcao(chave: string): number {
    const c = filtro.camadas;
    if (!chave.includes('=')) return contar(regiao, c, { [chave]: true });
    const [nome, valor] = chave.split('=');
    const sem: Camadas = { ...c, [nome]: undefined };
    if (!valor) return contar(regiao, sem, {});
    const v = nome === 'vaso' ? valor === 'vaso' : valor;
    return contar(regiao, sem, { [nome]: v });
  }

  function desenharCamadas(visiveis: number) {
    const n = camadasLigadas(filtro.camadas);
    ligadasEl.textContent = n === 0 ? '' : n === 1 ? '1 ligado' : `${n} ligados`;
    verLista.textContent = visiveis === 0 ? 'Nenhuma planta' : visiveis === 1 ? 'Ver a planta' : `Ver as ${visiveis} plantas`;
    limpar.setAttribute('aria-disabled', String(n === 0 && filtro.fio === undefined && filtro.largura === undefined));

    for (const el of contadores) {
      const k = contarOpcao(el.dataset.n ?? '');
      el.textContent = String(k);
      const sr = document.createElement('span');
      sr.className = 'visualmente-oculto';
      sr.textContent = k === 1 ? ' planta' : ' plantas';
      el.append(sr);
      el.toggleAttribute('data-zero', k === 0);
    }

    const { calcada } = filtro.camadas;
    const metade = filtro.fio !== undefined || filtro.largura !== undefined;
    desligarCalcada.hidden = !metade;
    calcadaTexto.toggleAttribute('data-ligada', Boolean(calcada));
    if (!calcada) {
      calcadaTexto.textContent = 'Responda as duas para filtrar.';
    } else if (calcada.largura < LARGURA_MIN_CALCADA_M) {
      calcadaTexto.textContent = `Com menos de ${metros(LARGURA_MIN_CALCADA_M)} m, nenhuma árvore: a calçada precisa ficar livre para quem anda.`;
    } else {
      const faixa = FAIXAS_LARGURA[calcada.largura] ?? `${metros(calcada.largura)} m`;
      calcadaTexto.textContent = `${calcada.temFio ? 'Com fio' : 'Sem fio'}, calçada de ${faixa}: ${plantas(visiveis)} com os filtros ligados.`;
    }
  }

  // A imagem leva as primeiras da lista como ela está na tela, com os filtros ligados.
  fazerImagem.addEventListener('click', () => {
    const lugar = `${municipio!.n}-${municipio!.uf}`;
    const visiveis = filtrar(regiao, filtro.camadas);
    void abrirImagem({
      gerar: () => imagemCidade({ cidade: lugar, bioma: bioma!, itens: itensCidade(visiveis), total: visiveis.length }),
      arquivo: `plantas-${municipio!.g}.jpg`,
      alt: `Imagem com plantas nativas para ${lugar}`,
      texto: `Plantas nativas para plantar em ${lugar}: ${location.href}`,
    });
  });

  /* ---------- lista ---------- */

  function linha(p: PlantaResumo, jaVistas: Set<string>, guardadas: Set<string>): HTMLLIElement {
    // ?b=: a ficha se tinge do bioma da região de onde a pessoa veio
    return preencherLinha(modelo, p, {
      href: `${url(`planta/${p.slug}/`)}?b=${slugBioma(bioma!)}`,
      // Calçada: com a camada ligada, só quem cabe na calçada da pessoa.
      calcada: filtro.camadas.calcada,
      vista: jaVistas.has(p.slug),
      guardada: guardadas.has(p.slug),
      flor: filtro.camadas.flor !== undefined,
    });
  }

  // A foto ganha o nome da transição só na linha clicada: nomes únicos e captura leve.
  quadroLista.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('[data-l-link]');
    if (!a) return;
    for (const img of quadroLista.querySelectorAll<HTMLImageElement>('img[style]')) img.style.viewTransitionName = '';
    const img = a.querySelector<HTMLImageElement>('[data-l-foto]');
    const slug = a.pathname.replace(/\/+$/, '').split('/').pop();
    if (img && slug) img.style.viewTransitionName = `foto-${slug}`;
    marcarSaida(a);
  });

  // Volta do bfcache: a foto da linha clicada ainda tem o nome da transição; limpa para não repetir.
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted || !raiz.isConnected) return;
    for (const img of quadroLista.querySelectorAll<HTMLImageElement>('img[style]')) img.style.viewTransitionName = '';
  });

  function desenhar() {
    const m = municipio!;
    const b = bioma!;
    const slug = slugBioma(b);
    document.documentElement.dataset.bioma = slug;
    lembrarBioma(slug); // a ficha aberta depois se tinge deste bioma, se a planta for de lá
    document.title = `${b} · ${m.n}-${m.uf} · Plantas Daqui`;

    // confirmadas para a região primeiro; contagens e camadas valem para todas
    const ordem = ordenarRegiao(todas, m.uf, b, biomasUf[m.uf]);
    regiao = ordem.lista;
    confirmadas = new Set(regiao.slice(0, ordem.confirmadas).map((p) => p.slug));
    const total = regiao.length;
    rBioma.textContent = b;
    rLugar.textContent = `${m.n}-${m.uf}`;
    rTotal.textContent = plantas(total);
    const busca = url(`busca/?b=${slug}`);
    catalogo.href = busca;
    for (const a of mudas) a.hash = m.uf.toLowerCase();
    catalogo2.href = busca;

    const visiveis = filtrar(regiao, filtro.camadas);
    const ligadas = camadasLigadas(filtro.camadas);
    const jaVistas = new Set(vistos());
    const guardadas = new Set(favoritos());
    const visConfirmadas = visiveis.filter((p) => confirmadas.has(p.slug));
    const visOutras = visiveis.filter((p) => !confirmadas.has(p.slug));
    lista.replaceChildren(...visConfirmadas.map((p) => linha(p, jaVistas, guardadas)));
    listaOutras.replaceChildren(...visOutras.map((p) => linha(p, jaVistas, guardadas)));
    divisor.hidden = visOutras.length === 0;

    lateral.hidden = total === 0;
    contagem.textContent =
      total === 0 ? '' : ligadas === 0 ? `Todas as ${plantas(total)}` : `${visiveis.length} de ${plantas(total)} com os filtros ligados`;

    // Região vazia: o que existe no catálogo e os outros biomas do município.
    vazioRegiao.hidden = total > 0;
    if (total === 0) {
      vazioRegiaoTexto.textContent = `Ainda não temos fichas de plantas de ${b} em ${m.uf}. No catálogo estão as nativas do bioma, com nome e onde ocorrem.`;
      const saidas: HTMLLIElement[] = [];
      for (const outro of m.b.filter((x) => x !== b)) {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'link';
        btn.textContent = `Ver plantas de ${outro}`;
        btn.addEventListener('click', () => escolherBioma(outro, true));
        li.append(btn);
        saidas.push(li);
      }
      const liCat = document.createElement('li');
      const aCat = document.createElement('a');
      aCat.href = busca;
      aCat.textContent = `Ver as nativas de ${b} no catálogo`;
      liCat.append(aCat);
      const liLugar = document.createElement('li');
      const aLugar = document.createElement('a');
      aLugar.href = url('/');
      aLugar.textContent = 'Trocar o lugar';
      liLugar.append(aLugar);
      vazioRegiaoSaidas.replaceChildren(...saidas, liCat, liLugar);
    }

    // Nada passa nas camadas: diferente de região vazia.
    fazerImagem.hidden = !visiveis.some((p) => p.foto);
    vazioCamadas.hidden = !(total > 0 && visiveis.length === 0);
    vazioCamadasTexto.textContent = `${total === 1 ? 'A planta desta região não passa' : `Nenhuma das ${total} plantas desta região passa`} ${ligadas === 1 ? 'no filtro ligado' : `nos ${ligadas} filtros ligados`}. Planta sem dado num campo não passa no filtro dele. Desligue algum ou limpe todos.`;

    catalogo.hidden = total === 0;
    desenharCamadas(visiveis.length);
  }

  void comecar();
}

document.addEventListener('astro:page-load', iniciar);
