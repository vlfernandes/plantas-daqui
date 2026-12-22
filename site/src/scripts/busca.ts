// /busca/: resultado enquanto a pessoa digita (espera 120 ms), só com os blocos do prefixo.
// ?q= preenche e é atualizado (link compartilhável); ?b=<bioma> filtra pelas espécies do bioma.
import { biomaPorSlug, doBioma, noBioma } from '../lib/biomas';
import {
  buscar,
  caminhoBloco,
  chavePrefixo,
  decodificarIds,
  LIMITE_PADRAO,
  MIN_TERMO,
  nomeExibido,
  normalizar,
  rotaEntrada,
} from '../lib/busca';
import { carregarJson } from '../lib/dados';
import { url } from '../lib/rotas';
import type { EntradaBusca, ResultadoBusca } from '../lib/tipos';
import { q } from './lugar';

type Manifesto = {
  blocos: string[];
  divididos: Record<string, string[]>;
  biomas: Record<string, { nome: string; n: number }>;
  total: number;
};

const ESPERA_MS = 120;
const AVISO_CARREGANDO_MS = 200;
const n = (x: number) => x.toLocaleString('pt-BR');
const caminhoChave = (k: string) => `dados/busca/${k}.json`;

function iniciar() {
  const el = document.querySelector<HTMLElement>('[data-busca]');
  if (!el || el.dataset.pronto) return;
  const raiz: HTMLElement = el;
  raiz.dataset.pronto = '1';

  const manifesto = JSON.parse(raiz.dataset.manifesto ?? '{}') as Manifesto;
  const existentes = new Set(manifesto.blocos);
  const divididos = new Set(Object.keys(manifesto.divididos));

  const form = q<HTMLFormElement>(raiz, '[data-b-form]');
  const termo = q<HTMLInputElement>(raiz, '[data-b-termo]');
  const campoBioma = q<HTMLInputElement>(raiz, '[data-b-campo-bioma]');
  const titulo = q<HTMLElement>(raiz, '[data-b-titulo]');
  const explica = q<HTMLElement>(raiz, '[data-b-explica]');
  const filtro = q<HTMLElement>(raiz, '[data-b-filtro]');
  const filtroNome = q<HTMLElement>(raiz, '[data-b-filtro-nome]');
  const tirar = q<HTMLAnchorElement>(raiz, '[data-b-tirar]');
  const resultados = q<HTMLElement>(raiz, '[data-b-resultados]');
  const status = q<HTMLElement>(raiz, '[data-b-status]');
  const lista = q<HTMLOListElement>(raiz, '[data-b-lista]');
  const saida = q<HTMLElement>(raiz, '[data-b-saida]');
  const tpl = document.querySelector<HTMLTemplateElement>('template[data-tpl-resultado]');
  if (!tpl) throw new Error('faltou template[data-tpl-resultado]');
  const modelo = tpl.content.firstElementChild as HTMLLIElement;

  /* ---------- bioma (?b=) ---------- */
  const params = new URLSearchParams(location.search);
  const bioma = biomaPorSlug(params.get('b'));
  const infoBioma = bioma ? manifesto.biomas[bioma.slug] : null;
  let idsBioma: Promise<Set<number>> | null = null;
  const idsDoBioma = () =>
    (idsBioma ??= carregarJson<number[]>(`dados/bioma/${bioma!.slug}.json`).then(decodificarIds)).catch((e) => {
      idsBioma = null;
      throw e;
    });

  if (bioma && infoBioma) {
    document.documentElement.dataset.bioma = bioma.slug;
    titulo.textContent = `Nativas ${doBioma(bioma.nome)}`;
    explica.textContent = `As ${n(infoBioma.n)} espécies do catálogo que ocorrem ${noBioma(bioma.nome)}, segundo a Flora e Funga do Brasil. A maioria ainda não tem ficha de cultivo; as que têm vêm primeiro. Procure pelo nome popular ou científico.`;
    filtroNome.textContent = doBioma(bioma.nome);
    filtro.hidden = false;
    campoBioma.value = bioma.slug;
    campoBioma.disabled = false;
    void idsDoBioma().catch(() => {}); // já baixa os ids enquanto a pessoa pensa no nome
  } else if (params.has('b')) {
    // bioma desconhecido no link: busca em todos, sem fingir um filtro
    delete document.documentElement.dataset.bioma;
  }

  /* ---------- blocos ---------- */
  async function carregarBloco(t: string): Promise<readonly EntradaBusca[]> {
    const p = chavePrefixo(t);
    // Termo de 2 letras num prefixo dividido: a lista do topo já vem ranqueada para todos os biomas;
    // com filtro de bioma, ela não basta, então junta os sub-blocos.
    if (bioma && t.length < 3 && divididos.has(p)) {
      const partes = await Promise.all(manifesto.divididos[p].map((k) => carregarJson<EntradaBusca[]>(caminhoChave(k))));
      return partes.flat();
    }
    const caminho = caminhoBloco(t, divididos);
    const chave = caminho.replace(/^dados\/busca\/|\.json$/g, '');
    if (!existentes.has(chave)) return [];
    return carregarJson<EntradaBusca[]>(caminho);
  }

  /* ---------- desenho ---------- */
  function linha(e: ResultadoBusca): HTMLLIElement {
    const li = modelo.cloneNode(true) as HTMLLIElement;
    const a = q<HTMLAnchorElement>(li, '[data-r-link]');
    a.href = url(rotaEntrada(e)) + (bioma && e.c ? `?b=${bioma.slug}` : '');
    const popular = q<HTMLElement>(li, '[data-r-popular]');
    const cientifico = q<HTMLElement>(li, '[data-r-cientifico]');
    if (e.p) {
      popular.textContent = e.p;
      cientifico.textContent = e.ci;
    } else {
      popular.textContent = e.ci;
      popular.classList.add('so-cientifico');
      cientifico.remove();
    }
    // Casou por outro nome (sinônimo, outro nome popular): diz qual, para o resultado fazer sentido.
    // Se o mesmo nome já é de outra espécie acima, o aviso é esse (para não parecer duplicata).
    const tambem = q<HTMLElement>(li, '[data-r-tambem]');
    if (e.mesmoNome) {
      tambem.textContent = `outra espécie também chamada ${e.mesmoNome}`;
    } else if (e.t !== normalizar(e.p) && e.t !== normalizar(e.ci)) {
      tambem.textContent = `achada por “${nomeExibido(e)}”`;
    }
    const tipo = q<HTMLElement>(li, '[data-r-tipo]');
    tipo.textContent = e.c ? 'com ficha' : 'catálogo';
    if (e.c) tipo.classList.add('com-ficha');
    return li;
  }

  function dizer(html: string) {
    status.innerHTML = html;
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

  function estadoInicial() {
    lista.replaceChildren();
    mostrarSaida([]);
    if (bioma && infoBioma) {
      resultados.hidden = false;
      dizer(`${n(infoBioma.n)} espécies nativas ${doBioma(bioma.nome)} · digite um nome`);
    } else {
      resultados.hidden = true;
      dizer('');
    }
  }

  /* ---------- busca ---------- */
  let pedido = 0;
  let espera: ReturnType<typeof setTimeout> | undefined;

  async function executar() {
    const texto = termo.value;
    const t = normalizar(texto);
    const meu = ++pedido;
    escreverUrl(texto);
    if (t.length === 0) return estadoInicial();
    resultados.hidden = false;
    if (t.length < MIN_TERMO) {
      lista.replaceChildren();
      mostrarSaida([]);
      dizer(`Digite pelo menos ${MIN_TERMO} letras`);
      return;
    }
    const aviso = setTimeout(() => {
      if (meu === pedido) {
        resultados.setAttribute('aria-busy', 'true');
        dizer('Procurando…');
      }
    }, AVISO_CARREGANDO_MS);
    try {
      const ids = bioma ? await idsDoBioma() : null;
      const r = await buscar(texto, carregarBloco, ids ? { filtro: (e) => ids.has(e.id) } : {});
      if (meu !== pedido) return;
      lista.replaceChildren(...r.map(linha));
      const ondeBusca = bioma ? ` entre as nativas ${doBioma(bioma.nome)}` : '';
      if (r.length === 0) {
        dizer(`Nenhum nome começa com ${citar(texto.trim())}${ondeBusca}`);
        const dicas: (HTMLElement | string)[] = [
          'Confira a grafia ou tente o começo do nome científico (por exemplo, Eugenia).',
        ];
        if (bioma) dicas.push(linkTodosBiomas(texto.trim()));
        mostrarSaida(dicas);
      } else {
        const fichas = r.filter((e) => e.c).length;
        const comFicha = fichas ? ` · ${fichas} com ficha` : '';
        dizer(
          r.length >= LIMITE_PADRAO
            ? `Os ${r.length} primeiros para ${citar(texto.trim())}${comFicha}`
            : `${r.length === 1 ? '1 espécie' : `${r.length} espécies`} para ${citar(texto.trim())}${comFicha}`,
        );
        mostrarSaida(r.length >= LIMITE_PADRAO ? ['Escreva mais do nome para afinar a lista.'] : []);
      }
    } catch {
      if (meu !== pedido) return;
      lista.replaceChildren();
      dizer('Não conseguimos carregar a busca');
      const tentar = document.createElement('button');
      tentar.type = 'button';
      tentar.textContent = 'Tentar de novo';
      tentar.addEventListener('click', () => {
        void executar();
        termo.focus();
      });
      mostrarSaida(['Pode ser a conexão. Os dados são do próprio site; tente de novo em instantes.', tentar]);
    } finally {
      clearTimeout(aviso);
      if (meu === pedido) resultados.removeAttribute('aria-busy');
    }
  }

  termo.addEventListener('input', () => {
    clearTimeout(espera);
    espera = setTimeout(() => void executar(), ESPERA_MS);
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearTimeout(espera);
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

  const inicial = params.get('q') ?? '';
  termo.value = inicial;
  if (normalizar(inicial)) void executar();
  else estadoInicial();
}

document.addEventListener('astro:page-load', iniciar);
