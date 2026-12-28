/**
 * Endereço que conta uma visita (GoatCounter, imagem de 1 px: sem cookie, sem script de fora). Vai só o
 * caminho da página: a busca e a cidade ficam na parte `?…`, que não é enviada. Nulo = não contar.
 */
export function enderecoVisita(base: string | undefined, pagina: URL, veioDe: string): string | null {
  if (!base || pagina.protocol !== 'https:') return null;
  const u = new URL(base);
  u.searchParams.set('p', pagina.pathname);
  try {
    const origem = new URL(veioDe).origin;
    if (origem !== pagina.origin) u.searchParams.set('r', origem);
  } catch {
    // sem página anterior
  }
  return u.href;
}
