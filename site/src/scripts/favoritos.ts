// /favoritos/: as fichas guardadas no aparelho, na ordem em que foram guardadas, com botão de tirar
// (e desfazer). Os dados das plantas vêm de dados/curadas.json.
import { alternarFavorito, favoritos } from '../lib/aparelho';
import { carregarJson } from '../lib/dados';
import { maiuscula } from '../lib/ficha';
import { url } from '../lib/rotas';
import type { PlantaResumo } from '../lib/tipos';
import { preencherLinha } from './linhaPlanta';
import { q } from './lugar';

const plantas = (n: number) => (n === 1 ? '1 planta guardada' : `${n} plantas guardadas`);

function iniciar() {
  const el = document.querySelector<HTMLElement>('[data-favoritos]');
  if (!el || el.dataset.pronto) return;
  const raiz: HTMLElement = el;
  raiz.dataset.pronto = '1';

  const estados = [...raiz.querySelectorAll<HTMLElement>('[data-f-e]')];
  const titulo = q<HTMLElement>(raiz, '[data-f-titulo]');
  const contagem = q<HTMLElement>(raiz, '[data-f-contagem]');
  const lista = q<HTMLOListElement>(raiz, '[data-f-lista]');
  const avisoTexto = q<HTMLElement>(raiz, '[data-f-aviso-texto]');
  const desfazer = q<HTMLButtonElement>(raiz, '[data-f-desfazer]');
  const tentar = q<HTMLButtonElement>(raiz, '[data-f-tentar]');
  const tpl = document.querySelector<HTMLTemplateElement>('template[data-tpl-linha]');
  if (!tpl) throw new Error('faltou template[data-tpl-linha]');
  const modelo = tpl.content.firstElementChild as HTMLLIElement;

  let porSlug = new Map<string, PlantaResumo>();
  let ultimaTirada: string | null = null;

  const mostrar = (nome: string) => {
    for (const e of estados) e.hidden = e.dataset.fE !== nome;
  };

  function linha(p: PlantaResumo): HTMLLIElement {
    const li = preencherLinha(modelo, p, { href: url(`planta/${p.slug}/`) });
    li.dataset.slug = p.slug;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tirar';
    b.dataset.tirar = p.slug;
    b.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18"></path></svg>';
    const t = document.createElement('span');
    t.textContent = 'Tirar';
    const oculto = document.createElement('span');
    oculto.className = 'visualmente-oculto';
    oculto.textContent = ` ${p.popular} dos favoritos`;
    b.append(t, oculto);
    li.append(b);
    return li;
  }

  function desenhar() {
    const guardadas = favoritos()
      .map((s) => porSlug.get(s))
      .filter((p): p is PlantaResumo => p !== undefined);
    if (guardadas.length === 0) {
      lista.replaceChildren();
      mostrar('vazio');
      return;
    }
    contagem.textContent = plantas(guardadas.length);
    lista.replaceChildren(...guardadas.map(linha));
    mostrar('lista');
  }

  function avisar(texto: string, comDesfazer: boolean) {
    avisoTexto.textContent = texto;
    desfazer.hidden = !comDesfazer;
  }

  lista.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-tirar]');
    if (!b) return;
    const slug = b.dataset.tirar!;
    const li = b.closest('li')!;
    // o foco vai para o "tirar" da linha seguinte (ou da anterior); sem linhas, para o título
    const vizinha = (li.nextElementSibling ?? li.previousElementSibling) as HTMLElement | null;
    const slugVizinha = vizinha?.dataset.slug;
    if (favoritos().includes(slug)) alternarFavorito(slug);
    ultimaTirada = slug;
    desenhar();
    avisar(`${maiuscula(porSlug.get(slug)?.popular ?? 'a planta')} saiu dos favoritos.`, true);
    const alvo = slugVizinha ? lista.querySelector<HTMLElement>(`[data-tirar="${CSS.escape(slugVizinha)}"]`) : null;
    if (alvo) alvo.focus();
    else desfazer.focus();
  });

  desfazer.addEventListener('click', () => {
    if (!ultimaTirada) return;
    const slug = ultimaTirada;
    ultimaTirada = null;
    if (!favoritos().includes(slug)) alternarFavorito(slug);
    desenhar();
    avisar(`${maiuscula(porSlug.get(slug)?.popular ?? 'a planta')} voltou para os favoritos.`, false);
    lista.querySelector<HTMLElement>(`[data-tirar="${CSS.escape(slug)}"]`)?.focus();
  });

  async function comecar() {
    if (favoritos().length === 0) {
      mostrar('vazio');
      return;
    }
    const aviso = setTimeout(() => mostrar('carregando'), 200);
    try {
      const curadas = await carregarJson<PlantaResumo[]>('dados/curadas.json');
      porSlug = new Map(curadas.map((p) => [p.slug, p]));
      desenhar();
    } catch {
      mostrar('erro');
    } finally {
      clearTimeout(aviso);
    }
  }

  tentar.addEventListener('click', () => {
    void comecar().then(() => titulo.focus());
  });

  void comecar();
}

document.addEventListener('astro:page-load', iniciar);
