// As espécies de cada família sem ficha (dados/familia/<nome>.json), para a busca. Ver lib/blocosBusca.ts.
import type { APIRoute } from 'astro';
import { rotasBusca } from '../../../lib/blocosBusca';

export const getStaticPaths = () => rotasBusca('familia/');

export const GET: APIRoute<{ conteudo: unknown }> = ({ props }) =>
  new Response(JSON.stringify(props.conteudo), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
