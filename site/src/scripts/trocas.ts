// /troque-por-nativa/: filtra as plantas de fora, abre a do endereço (#id) e, com a cidade lembrada nesta
// visita, põe na frente as nativas do estado.
import { normalizar } from '../lib/cidades';
import { cidadeLembrada } from '../lib/lugarLembrado';
import { daquiPrimeiro } from '../lib/trocas';
import { marcarSaida, reporPosicao } from '../lib/voltar';
import { q } from './lugar';

function iniciar() {
  const raiz = document.querySelector<HTMLElement>('[data-trocas]');
  if (!raiz || raiz.dataset.pronto) return;
  raiz.dataset.pronto = '1';
  const lista = q<HTMLElement>(raiz, '[data-t-lista]');
  const termo = q<HTMLInputElement>(raiz, '[data-t-termo]');
  const conta = q<HTMLElement>(raiz, '[data-t-conta]');
  const vazio = q<HTMLElement>(raiz, '[data-t-vazio]');
  const itens = [...lista.querySelectorAll('details')];
  q<HTMLElement>(raiz, '[data-t-procura]').hidden = false;

  const uf = cidadeLembrada()?.uf;
  if (uf) {
    for (const ul of lista.querySelectorAll('.nativas')) {
      const daqui = (li: Element) => (li as HTMLElement).dataset.uf!.split(' ').includes(uf);
      const linhas = daquiPrimeiro([...ul.children], daqui);
      for (const li of linhas.filter(daqui)) {
        const marca = q<HTMLElement>(li as HTMLElement, '[data-t-daqui]');
        marca.textContent = `nativa em ${uf}`;
        marca.hidden = false;
      }
      ul.replaceChildren(...linhas);
    }
  }

  function filtrar() {
    const busca = normalizar(termo.value);
    const achados = itens.filter((d) => d.dataset.busca!.includes(busca));
    for (const d of itens) d.hidden = !achados.includes(d);
    if (busca && achados.length === 1) achados[0].open = true;
    conta.textContent = achados.length === 1 ? '1 planta de fora' : `${achados.length} plantas de fora`;
    vazio.hidden = achados.length > 0;
  }
  termo.addEventListener('input', filtrar);

  // o endereço acompanha a planta aberta: dá para mandar o link e voltar da ficha no mesmo ponto
  lista.addEventListener('click', (e) => {
    const d = (e.target as Element).closest('details');
    if (!d) return;
    const link = (e.target as Element).closest<HTMLAnchorElement>('[data-l-link]');
    if (link) {
      history.replaceState(history.state, '', `#${d.id}`);
      marcarSaida(link);
    } else if ((e.target as Element).closest('summary')) {
      // o clique chega antes de abrir ou fechar
      history.replaceState(history.state, '', d.open ? location.pathname : `#${d.id}`);
    }
  });
  const pedido = itens.find((d) => `#${d.id}` === location.hash);
  if (pedido) {
    pedido.open = true;
    reporPosicao(lista);
  }
}

document.addEventListener('astro:page-load', iniciar);
