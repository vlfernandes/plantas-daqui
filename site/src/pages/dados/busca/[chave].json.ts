// Blocos de busca (dados/busca/<chave>.json): um por prefixo de 2 caracteres; os blocos grandes
// saem divididos em sub-blocos de 3 (manifesto na própria página de busca). Ver lib/blocosBusca.ts.
import type { APIRoute } from 'astro';
import { blocosPublicados } from '../../../lib/blocosBusca';
import type { EntradaBusca } from '../../../lib/tipos';

export function getStaticPaths() {
  return [...blocosPublicados().arquivos].map(([chave, entradas]) => ({ params: { chave }, props: { entradas } }));
}

export const GET: APIRoute<{ entradas: EntradaBusca[] }> = ({ props }) =>
  new Response(JSON.stringify(props.entradas), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
