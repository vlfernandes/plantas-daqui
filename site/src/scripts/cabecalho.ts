// Cabeçalho do computador (≥ 64rem; no tablet ele rola com a página): some ao descer e volta ao subir. O estado fica no <html>
// (data-cabecalho="escondido"), para quem gruda abaixo dele (camadas de /onde/) subir junto.
// Ouvintes registrados uma vez por carregamento do módulo (o roteador não reexecuta módulos):
// valem para todas as páginas, sem acumular a cada navegação. Sem JS, o cabeçalho só gruda.
import { direcaoCabecalho, MEDIA_CABECALHO_GRUDADO } from '../lib/navegacao';

const LIMIAR = 12;
const raiz = document.documentElement;
const largo = matchMedia(MEDIA_CABECALHO_GRUDADO);
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');

let ancora = scrollY;
let agendado = false;
// depois de uma troca de página, o primeiro salto de rolagem é o roteador restaurando o lugar
// (voltar), não a pessoa descendo: só reposiciona a âncora
let recemChegado = false;

// "header": o próprio <html> também ganha data-cabecalho quando ele some
const cabecalho = () => document.querySelector<HTMLElement>('header[data-cabecalho]');
const ativo = () => largo.matches && !semMovimento.matches;

function mostrar() {
  delete raiz.dataset.cabecalho;
}

function avaliar() {
  agendado = false;
  const y = scrollY;
  const c = cabecalho();
  if (!ativo() || !c || recemChegado) {
    recemChegado = false;
    mostrar();
    ancora = y;
    return;
  }
  const r = direcaoCabecalho(ancora, y, LIMIAR, c.offsetHeight);
  if (r === 'manter') return;
  // a âncora só anda quando há decisão: rolagem lenta (poucos px por quadro) também soma
  ancora = y;
  if (r === 'mostrar' || c.contains(document.activeElement)) mostrar();
  else raiz.dataset.cabecalho = 'escondido';
}

function agendar() {
  if (agendado) return;
  agendado = true;
  requestAnimationFrame(avaliar);
}

addEventListener('scroll', agendar, { passive: true });
// foco por teclado dentro do cabeçalho escondido: ele volta
document.addEventListener('focusin', (e) => {
  if (e.target instanceof Node && cabecalho()?.contains(e.target)) mostrar();
});
largo.addEventListener('change', agendar);
semMovimento.addEventListener('change', agendar);
// página nova (roteador): o <html> recebe os atributos da página nova; recomeça da rolagem atual
function recomecar() {
  mostrar();
  ancora = scrollY;
  recemChegado = true;
}
document.addEventListener('astro:after-swap', recomecar);
