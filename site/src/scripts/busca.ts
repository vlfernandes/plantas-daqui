// /busca/: a cada letra, as plantas com ficha na hora (já estão no aparelho); depois de 120 ms sem digitar,
// o resto do catálogo, em blocos. ?q= preenche e é atualizado (link compartilhável); ?b=<bioma> filtra.
import { atalhoDaBusca } from '../lib/atalhosBusca';
import { cidadeLembrada } from '../lib/lugarLembrado';
import { BIOMAS, biomaPorSlug, doBioma, noBioma } from '../lib/biomas';
import {
  criarBusca, MIN_TERMO, preparar, rotaResultado, rotuloTambem, trechos,
  type Busca, type Consulta, type Resposta, type Resultado,
} from '../lib/busca';
import { carregarJson } from '../lib/dados';
import { nomeDigitado, type IndiceNomes } from '../lib/nomeBusca';
import { url } from '../lib/rotas';
import { soCientifico } from '../lib/rotulos';
import { marcarSaida, reporPosicao } from '../lib/voltar';
import { q } from './lugar';

const ESPERA_MS = 120;
const AVISO_CARREGANDO_MS = 200;
/** Espera o fim da digitação para falar o resultado ao leitor de tela. */
const ANUNCIO_MS = 700;
const POR_VEZ = 30;
const n = (x: number) => x.toLocaleString('pt-BR');
const especies = (x: number) => (x === 1 ? '1\u00a0espécie' : `${n(x)}\u00a0espécies`);

// Fica entre navegações: ao voltar de uma ficha, a lista sai sem baixar nada.
let motor: Busca | null = null;
let abrindo: Promise<Busca> | null = null;
const abrirMotor = () =>
  (abrindo ??= criarBusca((c) => carregarJson(`dados/${c}.json`))
    .then((m) => (motor = m))
    .catch((e) => {
      abrindo = null;
      throw e;
    }));

function iniciar() {
  const el = document.querySelector<HTMLElement>('[data-busca]');
  if (!el || el.dataset.pronto) return;
  const raiz: HTMLElement = el;
  raiz.dataset.pronto = '1';

  const nPorBioma = JSON.parse(raiz.dataset.biomas ?? '{}') as Record<string, number>;

  const nomes = JSON.parse(raiz.dataset.nomes ?? '{}') as IndiceNomes;

  const form = q<HTMLFormElement>(raiz, '[data-b-form]');
  const mesmoNome = q<HTMLElement>(raiz, '[data-b-nome]');
  const atalho = q<HTMLElement>(raiz, '[data-b-atalho]');
  const linkAtalho = q<HTMLAnchorElement>(raiz, '[data-b-atalho-link]');
  const cidade = cidadeLembrada();
  const linkNome = q<HTMLAnchorElement>(raiz, '[data-b-nome-link]');
  const termo = q<HTMLInputElement>(raiz, '[data-b-termo]');
  const campoBioma = q<HTMLInputElement>(raiz, '[data-b-campo-bioma]');
  const titulo = q<HTMLElement>(raiz, '[data-b-titulo]');
  const explica = q<HTMLElement>(raiz, '[data-b-explica]');
  const filtro = q<HTMLElement>(raiz, '[data-b-filtro]');
  const filtroNome = q<HTMLElement>(raiz, '[data-b-filtro-nome]');
  const tirar = q<HTMLAnchorElement>(raiz, '[data-b-tirar]');
  const resultados = q<HTMLElement>(raiz, '[data-b-resultados]');
  const status = q<HTMLElement>(raiz, '[data-b-status]');
  const anuncio = q<HTMLElement>(raiz, '[data-b-anuncio]');
  const lista = q<HTMLOListElement>(raiz, '[data-b-lista]');
  const saida = q<HTMLElement>(raiz, '[data-b-saida]');
  const tpl = document.querySelector<HTMLTemplateElement>('template[data-tpl-resultado]');
  if (!tpl) throw new Error('faltou template[data-tpl-resultado]');
  const modelo = tpl.content.firstElementChild as HTMLLIElement;

  /* ---------- bioma (?b=) ---------- */
  const params = new URLSearchParams(location.search);
  const bioma = biomaPorSlug(params.get('b'));
  const indiceBioma = bioma ? BIOMAS.indexOf(bioma) : undefined;
  if (bioma) {
    document.documentElement.dataset.bioma = bioma.slug;
    titulo.textContent = `Nativas ${doBioma(bioma.nome)}`;
    explica.textContent = `As ${n(nPorBioma[bioma.slug])} espécies nativas que a Flora e Funga do Brasil registra ${noBioma(bioma.nome)}. A maioria ainda não tem ficha de cultivo.`;
    filtroNome.textContent = doBioma(bioma.nome);
    filtro.hidden = false;
    campoBioma.value = bioma.slug;
    campoBioma.disabled = false;
  } else if (params.has('b')) {
    // bioma desconhecido no link: busca em todos, sem fingir um filtro
    delete document.documentElement.dataset.bioma;
  }

  /* ---------- desenho ---------- */
  function escrever(el: HTMLElement, nome: string, consulta: Consulta) {
    el.replaceChildren(
      ...trechos(nome, consulta).map(({ t, m }) => (m ? Object.assign(document.createElement('mark'), { textContent: t }) : t)),
    );
  }

  function linha(e: Resultado, consulta: Consulta, familia: string | null): HTMLLIElement {
    const li = modelo.cloneNode(true) as HTMLLIElement;
    const a = q<HTMLAnchorElement>(li, '[data-r-link]');
    a.href = url(rotaResultado(e)) + (bioma && e.c ? `?b=${bioma.slug}` : '');
    const popular = q<HTMLElement>(li, '[data-r-popular]');
    escrever(popular, e.p || e.ci, consulta);
    if (e.p && !soCientifico(e.p, e.ci)) escrever(q<HTMLElement>(li, '[data-r-cientifico]'), e.ci, consulta);
    else popular.classList.add('so-cientifico');
    const daFamilia = Object.assign(document.createElement(e.f === familia ? 'mark' : 'span'), { textContent: e.f });
    q<HTMLElement>(li, '[data-r-familia]').append(daFamilia);
    // Casou por outro nome (sinônimo, outro popular, variedade): diz qual, para o resultado fazer sentido.
    const tambem = rotuloTambem(e, consulta);
    if (tambem) escrever(q<HTMLElement>(li, '[data-r-tambem]'), tambem, consulta);
    const tipo = q<HTMLElement>(li, '[data-r-tipo]');
    tipo.textContent = e.c ? 'com ficha' : 'catálogo';
    if (e.c) tipo.classList.add('com-ficha');
    return li;
  }

  let falar: ReturnType<typeof setTimeout> | undefined;
  function dizer(html: string, anunciar = true) {
    status.innerHTML = html;
    clearTimeout(falar);
    if (anunciar) falar = setTimeout(() => (anuncio.textContent = status.textContent), ANUNCIO_MS);
  }
  const citar = (s: string) => {
    const q = document.createElement('q');
    q.textContent = s;
    return q.outerHTML;
  };

  function mostrarSaida(itens: (HTMLElement | string)[]) {
    saida.replaceChildren(...itens.map((i) => (typeof i === 'string' ? Object.assign(document.createElement('p'), { textContent: i }) : i)));
    saida.hidden = itens.length === 0;
  }

  function linkTodosBiomas(t: string): HTMLAnchorElement {
    const a = document.createElement('a');
    a.href = `${url('busca/')}?q=${encodeURIComponent(t)}`;
    a.textContent = 'Buscar em todos os biomas';
    return a;
  }

  function escreverUrl(texto: string) {
    const p = new URLSearchParams();
    if (texto.trim()) p.set('q', texto.trim());
    if (bioma) p.set('b', bioma.slug);
    const busca = p.toString();
    history.replaceState(history.state, '', `${location.pathname}${busca ? `?${busca}` : ''}`);
  }

  /** Pediu algo que não é nome de planta ("mudas", "trepadeira"): o caminho para a página que responde. */
  function mostrarAtalho(texto: string) {
    const a = atalhoDaBusca(texto, cidade);
    atalho.hidden = !a;
    if (!a) return;
    linkAtalho.href = url(a.caminho);
    linkAtalho.textContent = a.texto;
  }

  /** O nome inteiro que várias plantas dividem tem página própria, com todas lado a lado. */
  function mostrarNome(texto: string) {
    const achado = nomeDigitado(texto, nomes);
    mesmoNome.hidden = !achado;
    if (!achado) return;
    const [slug, nome, quantas] = achado;
    linkNome.href = url(`nome/${slug}/`);
    linkNome.textContent = `${quantas} plantas se chamam ${nome}: ver onde ocorre cada uma`;
  }

  function estadoInicial() {
    mostrarNome('');
    lista.replaceChildren();
    mostrarSaida([]);
    if (bioma) {
      resultados.hidden = false;
      dizer(`${n(nPorBioma[bioma.slug])} espécies nativas ${doBioma(bioma.nome)} · digite um nome`);
    } else {
      resultados.hidden = true;
      dizer('');
    }
  }

  /* ---------- busca ---------- */
  let pedido = 0;
  let espera: ReturnType<typeof setTimeout> | undefined;
  /** O que está na tela: a resposta, o termo dela e quantas linhas já foram desenhadas. */
  let atual: { r: Resposta; consulta: Consulta; quantas: number } | null = null;

  function desenharMais(quantas = POR_VEZ) {
    if (!atual) return;
    const { r, consulta, quantas: ja } = atual;
    // Só destaca a família quando a lista também tem plantas achadas pelo nome
    const familia = r.itens.every((e) => e.f === r.familia) ? null : r.familia;
    lista.append(...r.itens.slice(ja, ja + quantas).map((e) => linha(e, consulta, familia)));
    atual.quantas = Math.min(ja + quantas, r.itens.length);
  }

  function resumo(r: Resposta, texto: string): string {
    const fichas = r.itens.filter((e) => e.c).length;
    const conta = r.completa || r.falhou
      ? `${especies(r.itens.length)}${fichas ? ` · ${n(fichas)}\u00a0com\u00a0ficha` : ''}`
      : `as primeiras${fichas ? ` · ${n(fichas)}\u00a0com\u00a0ficha` : ''}`;
    if (r.familia) {
      const soFamilia = r.itens.every((e) => e.f === r.familia);
      return `${soFamilia ? '' : `${citar(texto)} e `}${soFamilia ? 'Família' : 'família'} ${r.familia} · ${conta}`;
    }
    return r.aproximado ? `Mostrando ${citar(r.aproximado)} · ${conta}` : `${citar(texto)} · ${conta}`;
  }

  function mostrar(r: Resposta, texto: string, quantas = POR_VEZ) {
    atual = { r, consulta: preparar(r.aproximado ?? texto), quantas: 0 };
    mostrarNome(r.aproximado ?? texto);
    lista.replaceChildren();
    desenharMais(quantas);
    if (r.itens.length) dizer(resumo(r, texto));
    else dizer(`Nenhuma planta para ${citar(texto)}${bioma ? ` entre as nativas ${doBioma(bioma.nome)}` : ''}`);
    rodape(r, texto);
  }

  function rodape(r: Resposta, texto: string) {
    const itens: (HTMLElement | string)[] = [];
    if (r.falhou) itens.push('O resto do catálogo não carregou. Confira a conexão.', botao('Tentar de novo', tentarDeNovo));
    if (atual && atual.quantas < r.itens.length) {
      itens.push(
        botao('Mostrar mais', () => {
          const primeira = atual!.quantas;
          desenharMais();
          rodape(r, texto);
          links()[primeira]?.focus();
        }),
      );
    } else if (!r.completa && !r.falhou) itens.push('Escreva mais do nome para ver o resto.');
    if (!r.itens.length && !r.falhou) {
      itens.push('Confira a grafia ou tente só uma parte do nome.');
      if (bioma) itens.push(linkTodosBiomas(texto));
    }
    mostrarSaida(itens);
  }

  function botao(texto: string, aoTocar: () => void): HTMLButtonElement {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: texto });
    b.addEventListener('click', aoTocar);
    return b;
  }
  function tentarDeNovo() {
    void executar();
    termo.focus();
  }

  /** Enquanto o catálogo não chega: as plantas com ficha, que já estão no aparelho. */
  function adiantar(texto: string) {
    if (!motor || preparar(texto).junto.length < MIN_TERMO) return;
    const r = motor.imediata(texto, indiceBioma);
    if (!r.itens.length) return;
    resultados.hidden = false;
    mostrarNome(texto);
    atual = { r, consulta: preparar(texto), quantas: 0 };
    lista.replaceChildren();
    desenharMais();
    mostrarSaida([]);
    dizer(`${citar(texto)} · procurando…`, false);
  }

  async function executar(quantas = POR_VEZ) {
    if (!raiz.isConnected) return; // já saiu da página: não mexe no endereço da outra
    const texto = termo.value.trim();
    const meu = ++pedido;
    escreverUrl(texto);
    const letras = preparar(texto).junto.length;
    if (letras < MIN_TERMO) {
      atual = null;
      if (letras === 0 && !texto) return estadoInicial();
      resultados.hidden = false;
      mostrarNome('');
      lista.replaceChildren();
      mostrarSaida([]);
      return dizer(`Digite pelo menos ${MIN_TERMO} letras`);
    }
    resultados.hidden = false;
    resultados.setAttribute('aria-busy', 'true');
    const aviso = setTimeout(() => {
      if (meu === pedido) dizer(`${citar(texto)} · procurando…`, false);
    }, AVISO_CARREGANDO_MS);
    try {
      if (!motor) {
        await abrirMotor();
        if (meu !== pedido) return;
        if (quantas === POR_VEZ) adiantar(texto);
      }
      const r = await motor!.buscar(texto, indiceBioma);
      if (meu === pedido) mostrar(r, texto, quantas);
    } catch {
      if (meu !== pedido) return;
      atual = null;
      lista.replaceChildren();
      dizer('Não conseguimos carregar a busca');
      mostrarSaida(['Confira a conexão e tente de novo.', botao('Tentar de novo', tentarDeNovo)]);
    } finally {
      clearTimeout(aviso);
      if (meu === pedido) resultados.removeAttribute('aria-busy');
    }
  }

  termo.addEventListener('input', () => {
    mostrarAtalho(termo.value);
    clearTimeout(espera);
    pedido++; // o que ainda estiver a caminho é de um termo antigo
    adiantar(termo.value.trim());
    espera = setTimeout(() => void executar(), ESPERA_MS);
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearTimeout(espera);
    if (matchMedia('(pointer: coarse)').matches) termo.blur(); // recolhe o teclado, que cobre a lista
    void executar();
  });

  // Setas: do campo para a lista e dentro dela; Esc volta ao campo.
  const links = () => [...lista.querySelectorAll<HTMLAnchorElement>('[data-r-link]')];
  termo.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && links().length) {
      e.preventDefault();
      links()[0].focus();
    }
  });
  lista.addEventListener('keydown', (e) => {
    const todos = links();
    const i = todos.indexOf(document.activeElement as HTMLAnchorElement);
    if (i < 0) return;
    if (e.key === 'ArrowDown' && i < todos.length - 1) {
      e.preventDefault();
      todos[i + 1].focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      (i === 0 ? termo : todos[i - 1]).focus();
    } else if (e.key === 'Escape') {
      termo.focus();
    }
  });

  tirar.href = url('busca/');
  tirar.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    const t = termo.value.trim();
    tirar.href = `${url('busca/')}${t ? `?q=${encodeURIComponent(t)}` : ''}`;
  });

  // Ao abrir um resultado, a entrada do histórico guarda onde a lista estava; ao voltar, ela volta igual.
  lista.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('[data-r-link]');
    if (a) marcarSaida(a);
    history.replaceState({ ...history.state, busca: { quantas: atual?.quantas ?? POR_VEZ, y: scrollY } }, '');
  });

  termo.value = params.get('q') ?? '';
  mostrarAtalho(termo.value);
  void abrirMotor().catch(() => {}); // já baixa as curadas enquanto a pessoa pensa no nome
  if (termo.value.trim()) {
    const volta = history.state?.busca as { quantas: number; y: number } | undefined;
    void executar(volta?.quantas).then(() => {
      if (!volta) return;
      scrollTo({ top: volta.y, behavior: 'instant' });
      reporPosicao(lista, '[data-r-link]');
    });
  } else estadoInicial();
}

document.addEventListener('astro:page-load', iniciar);
