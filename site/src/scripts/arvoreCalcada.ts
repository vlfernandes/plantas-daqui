// /arvore-na-calcada/: cidade + fio + largura → plantas que cabem, com as do guia da cidade primeiro.
import { vistos } from '../lib/aparelho';
import { escreverEstado, lerEstado, separarParaCidade, textoCabe, type Estado, type ParaCidade } from '../lib/arvoreCalcada';
import { slugBioma } from '../lib/biomas';
import { LARGURA_GRANDE_M, LARGURA_MEDIO_M, LARGURA_MIN_CALCADA_M, metros, type Calcada } from '../lib/calcada';
import { carregarJson } from '../lib/dados';
import { escreverFiltro } from '../lib/filtros';
import { cidadeLembrada, lembrarCidade } from '../lib/lugarLembrado';
import { url } from '../lib/rotas';
import type { Bioma, Municipio, PlantaResumo } from '../lib/tipos';
import { marcarSaida, reporPosicao } from '../lib/voltar';
import { preencherLinha } from './linhaPlanta';
import { ligarFormLugar, municipios, q } from './lugar';

const curadas = () => carregarJson<PlantaResumo[]>('dados/curadas.json');
const plantas = (n: number) => (n === 1 ? '1 planta cabe' : `${n} plantas cabem`);

const porte = (c: Calcada) => {
  if (c.largura < LARGURA_MIN_CALCADA_M) return 'nenhum';
  if (c.temFio || c.largura < LARGURA_MEDIO_M) return 'pequeno';
  return c.largura < LARGURA_GRANDE_M ? 'medio' : 'grande';
};

function iniciar() {
  const el = document.querySelector<HTMLElement>('[data-arvore-calcada]');
  if (!el || el.dataset.pronto) return;
  const raiz: HTMLElement = el;
  raiz.dataset.pronto = '1';

  const ufBiomas = JSON.parse(raiz.dataset.ufBiomas ?? '{}') as Record<string, Bioma[]>;
  const guias = JSON.parse(raiz.dataset.guias ?? '{}') as Record<string, string[]>;
  const lugarForm = q<HTMLElement>(raiz, '[data-lugar-form]');
  const lugarOk = q<HTMLElement>(raiz, '[data-lugar-ok]');
  const lugarNome = q<HTMLElement>(raiz, '[data-lugar-nome]');
  const respostas = q<HTMLFormElement>(raiz, '[data-respostas]');
  const desenho = q<SVGElement>(raiz, '[data-desenho]');
  const cabe = q<HTMLElement>(raiz, '[data-cabe]');
  const resumo = q<HTMLElement>(raiz, '[data-resumo]');
  const ver = q<HTMLAnchorElement>(raiz, '[data-ver]');
  const resultado = q<HTMLElement>(raiz, '[data-resultado]');
  const espera = q<HTMLElement>(raiz, '[data-espera]');
  const contagem = q<HTMLElement>(raiz, '[data-contagem]');
  const vazio = q<HTMLElement>(raiz, '[data-vazio]');
  const vazioTexto = q<HTMLElement>(raiz, '[data-vazio-texto]');
  const mais = q<HTMLAnchorElement>(raiz, '[data-mais]');
  const mudas = q<HTMLAnchorElement>(raiz, '[data-mudas]');
  const modelo = q<HTMLTemplateElement>(document, 'template[data-tpl-linha]').content.firstElementChild as HTMLLIElement;

  let estado: Estado = lerEstado(location.search);
  let cidade: Municipio | null = null;
  let todas: PlantaResumo[] | null = null;
  let falhou = false;
  let reposta = false; // a rolagem de quem voltou da ficha só se repõe na primeira vez

  q<HTMLElement>(raiz, '[data-painel]').hidden = false;
  for (const i of respostas.querySelectorAll('input')) {
    i.checked = i.name === 'fio' ? estado.fio === (i.value === 'sim') && estado.fio !== undefined : Number(i.value) === estado.largura;
  }

  const lugar = ligarFormLugar(q<HTMLFormElement>(raiz, '[data-form-lugar]'), {
    preaquecer: () => void curadas().catch(() => {}),
    mostrar: (m, atual) => {
      if (!atual()) return false;
      escolherCidade(m);
      lugarNome.focus();
      return true;
    },
  });

  function escolherCidade(m: Municipio) {
    cidade = m;
    estado = { ...estado, g: m.g };
    lembrarCidade(m);
    lugarNome.textContent = `${m.n}-${m.uf}`;
    lugarForm.hidden = true;
    lugarOk.hidden = false;
    if (m.b[0]) document.documentElement.dataset.bioma = slugBioma(m.b[0]);
    void atualizar();
  }

  q<HTMLButtonElement>(raiz, '[data-lugar-trocar]').addEventListener('click', () => {
    cidade = null;
    estado = { ...estado, g: undefined };
    lugar.limpar();
    lugarForm.hidden = false;
    lugarOk.hidden = true;
    delete document.documentElement.dataset.bioma;
    void atualizar();
    q<HTMLInputElement>(raiz, '[data-cep]').focus();
  });

  respostas.addEventListener('submit', (e) => e.preventDefault());
  respostas.addEventListener('change', () => {
    const fd = new FormData(respostas);
    const fio = fd.get('fio');
    const largura = fd.get('largura');
    estado = { g: estado.g, fio: fio ? fio === 'sim' : undefined, largura: largura ? Number(largura) : undefined };
    void atualizar();
  });

  async function atualizar() {
    history.replaceState(history.state, '', `${location.pathname}${escreverEstado(estado)}`);
    const { fio, largura } = estado;
    if (fio === undefined) delete desenho.dataset.fio;
    else desenho.dataset.fio = fio ? 'sim' : 'nao';
    if (largura === undefined) delete desenho.dataset.largura;
    else desenho.dataset.largura = String(largura);

    // calçada estreita demais não depende do fio
    const estreita = largura !== undefined && largura < LARGURA_MIN_CALCADA_M;
    const calcada: Calcada | null = largura !== undefined && (fio !== undefined || estreita) ? { temFio: fio ?? false, largura } : null;
    if (calcada) desenho.dataset.porte = porte(calcada);
    else delete desenho.dataset.porte;
    cabe.textContent = calcada ? textoCabe(calcada) : 'O que cabe';
    ver.hidden = true;
    resultado.hidden = true;
    espera.hidden = false;

    if (estreita) {
      resumo.textContent = `Com menos de ${metros(LARGURA_MIN_CALCADA_M)} m, a árvore atrapalha quem anda. Plante no quintal ou em vaso.`;
      return;
    }
    const falta = [!cidade && 'a cidade', fio === undefined && 'o fio', largura === undefined && 'a largura'].filter(Boolean);
    if (!calcada || !cidade) {
      resumo.textContent = falta.length === 3 ? 'Responda às perguntas para ver.' : `Falta dizer ${falta.join(' e ')}.`;
      return;
    }
    if (!todas) {
      resumo.textContent = 'Carregando as plantas…';
      try {
        todas = await curadas();
        falhou = false;
      } catch {
        falhou = true;
      }
      if (falhou) {
        resumo.textContent = 'Não conseguimos carregar as plantas. Confira a conexão e escolha a largura de novo.';
        return;
      }
      return void atualizar(); // as respostas podem ter mudado enquanto carregava
    }
    desenhar(cidade, calcada, todas);
  }

  function desenhar(m: Municipio, calcada: Calcada, lista: PlantaResumo[]) {
    const r = separarParaCidade(lista, m, calcada, guias[m.g] ?? [], ufBiomas[m.uf]);
    const n = r.guia.length + r.confirmadas.length + r.outras.length;
    const jaVistas = new Set(vistos());
    for (const nome of ['guia', 'confirmadas', 'outras'] as (keyof ParaCidade)[]) {
      const grupo = q<HTMLElement>(raiz, `[data-grupo="${nome}"]`);
      grupo.hidden = r[nome].length === 0;
      q<HTMLElement>(grupo, 'ol').replaceChildren(
        ...r[nome].map((p) =>
          preencherLinha(modelo, p, {
            href: `${url(`planta/${p.slug}/`)}?b=${slugBioma(m.b.find((b) => p.biomas.includes(b))!)}`,
            calcada,
            vista: jaVistas.has(p.slug),
          }),
        ),
      );
    }
    q<HTMLElement>(raiz, '[data-guia-titulo]').textContent = `No guia de arborização de ${m.n}`;
    // um grupo só não precisa de título
    q<HTMLElement>(raiz, '[data-grupo="confirmadas"] .divisor').hidden = r.guia.length === 0;

    const lugarTexto = `${m.n}-${m.uf}`;
    contagem.textContent = `${plantas(n)} na sua calçada em ${lugarTexto}`;
    resumo.textContent = n === 0 ? `Ainda não temos planta de ${lugarTexto} para essa calçada.` : `${n} ${n === 1 ? 'planta nativa' : 'plantas nativas'} do seu estado.`;
    vazio.hidden = n > 0;
    vazioTexto.textContent = `Ainda não temos ficha de planta nativa de ${lugarTexto} que caiba nessa calçada.`;
    mais.href = `${url('onde/')}?m=${m.g}&f=${escreverFiltro({ camadas: { calcada } })}`;
    mudas.hash = m.uf.toLowerCase();
    resultado.hidden = false;
    espera.hidden = true;
    ver.hidden = n === 0;
    if (!reposta) reporPosicao(resultado);
    reposta = true;
  }

  resultado.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('[data-l-link]');
    if (a) marcarSaida(a);
  });

  async function comecar() {
    const lembrada = cidadeLembrada();
    if (!estado.g || lembrada?.g === estado.g) {
      if (lembrada) return escolherCidade(lembrada);
      return void atualizar();
    }
    const pedida = estado.g;
    void atualizar();
    const m = (await municipios().catch(() => [])).find((x) => x.g === pedida);
    if (m && !cidade && estado.g === pedida) escolherCidade(m);
  }
  void comecar();
}

document.addEventListener('astro:page-load', iniciar);
