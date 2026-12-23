// Arquivos da busca (dados/busca/<chave>.json): as curadas, os blocos do catálogo e as palavras para
// corrigir erros de digitação. Ver lib/blocosBusca.ts.
import type { APIRoute } from 'astro';
import { rotasBusca } from '../../../lib/blocosBusca';

export const getStaticPaths = () => rotasBusca('busca/');

export const GET: APIRoute<{ conteudo: unknown }> = ({ props }) =>
  new Response(JSON.stringify(props.conteudo), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
