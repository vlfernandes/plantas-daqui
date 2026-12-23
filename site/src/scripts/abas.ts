// Troca de abas sem espera: as páginas das abas são buscadas antes, com a página parada, e a aba tocada
// acende na hora, sem aguardar a página nova.
const LINKS = '.barra-abas a, header[data-cabecalho] nav a';
const buscadas = new Set<string>();

function buscarAntes() {
  const rede = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (rede?.saveData || /2g/.test(rede?.effectiveType ?? '')) return;
  for (const a of document.querySelectorAll<HTMLAnchorElement>(LINKS)) {
    const destino = a.origin + a.pathname;
    if (a.origin !== location.origin || a.pathname === location.pathname || buscadas.has(destino)) continue;
    buscadas.add(destino);
    // fica no cache do navegador, de onde o roteador a lê
    fetch(destino, { priority: 'low' } as RequestInit).catch(() => buscadas.delete(destino));
  }
}

document.addEventListener('astro:before-preparation', (e) => {
  const destino = (e as Event & { to?: URL }).to?.pathname;
  const abas = [...document.querySelectorAll<HTMLAnchorElement>('.barra-abas a')];
  const nova = abas.find((a) => a.pathname === destino);
  if (!nova) return;
  for (const a of abas) a.removeAttribute('aria-current');
  nova.setAttribute('aria-current', 'page');
});

document.addEventListener('astro:page-load', () => {
  if ('requestIdleCallback' in window) requestIdleCallback(buscarAntes, { timeout: 4000 });
  else setTimeout(buscarAntes, 1500);
});
