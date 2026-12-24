// Preenche uma linha de components/LinhaPlanta.astro (clone do <template data-tpl-linha>) com uma
// planta: foto e crédito, nomes, selos que valem para ela (calçada sempre com a condição), porte e luz.
import { textoSeloCalcada, type Calcada } from '../lib/calcada';
import { usarFotoNossa } from '../lib/fotoNossa';
import { creditoFoto, fotoPequena, soCientifico, textoLuz, textoPorte } from '../lib/rotulos';
import { seloAmeacada } from '../lib/selos';
import type { PlantaResumo } from '../lib/tipos';
import { q } from './lugar';

export type OpcoesLinha = {
  href: string;
  /** Camada de calçada ligada: o selo só aparece para quem cabe na calçada respondida. */
  calcada?: Calcada;
  /** Mostra o rótulo "Já vista". */
  vista?: boolean;
};

export function preencherLinha(modelo: HTMLLIElement, p: PlantaResumo, opcoes: OpcoesLinha): HTMLLIElement {
  const li = modelo.cloneNode(true) as HTMLLIElement;
  const a = q<HTMLAnchorElement>(li, '[data-l-link]');
  a.href = opcoes.href;
  const img = q<HTMLImageElement>(li, '[data-l-foto]');
  const credito = q<HTMLElement>(li, '[data-l-credito]');
  if (p.foto) {
    usarFotoNossa(img, p.foto.url, 'mini', fotoPequena(p.foto.url));
    credito.textContent = creditoFoto(p.foto);
  } else {
    img.remove();
  }
  q<HTMLElement>(li, '[data-l-popular]').textContent = p.popular;
  q<HTMLElement>(li, '[data-l-cientifico]').textContent = soCientifico(p.popular, p.cientifico) ? '' : p.cientifico;

  const vale: Record<string, boolean> = {
    abelhas: p.abelhas,
    aves: p.aves,
    fruta: p.frutifera === true,
    pets: p.pets_sem_relatos,
    ameacada: p.ameacada !== null,
    espinhos: p.espinhos,
  };
  const seloCalcada = textoSeloCalcada(p, opcoes.calcada);
  vale.calcada = seloCalcada !== null;
  for (const selo of li.querySelectorAll<HTMLElement>('[data-selo]')) {
    const id = selo.dataset.selo ?? '';
    if (!vale[id]) {
      selo.remove();
      continue;
    }
    if (id === 'ameacada' && p.ameacada) {
      selo.title = seloAmeacada(p.ameacada).completo;
      q<HTMLElement>(selo, '[data-selo-texto]').textContent = selo.title;
    }
    if (id === 'calcada' && seloCalcada) {
      selo.title = seloCalcada.completo;
      q<HTMLElement>(selo, '[data-selo-texto]').textContent = seloCalcada.completo;
      q<HTMLElement>(selo, '[data-selo-rotulo]').textContent = seloCalcada.curto;
    }
  }
  q<HTMLElement>(li, '[data-l-porte]').textContent = textoPorte(p.porte_m);
  q<HTMLElement>(li, '[data-l-luz]').textContent = textoLuz(p.luz);
  if (opcoes.vista) {
    li.dataset.vista = '';
    q<HTMLElement>(li, '[data-l-vista]').hidden = false;
  }
  return li;
}
