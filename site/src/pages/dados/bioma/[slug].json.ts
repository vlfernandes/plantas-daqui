// Ids das espécies do catálogo de um bioma, em diferenças (lib/busca.ts decodificarIds): a busca com
// ?b=<bioma> filtra por eles sem baixar o catálogo inteiro.
import type { APIRoute } from 'astro';
import { idsPorBioma } from '../../../lib/biomaIds';

export function getStaticPaths() {
  return [...idsPorBioma()].map(([slug, ids]) => ({ params: { slug }, props: { ids } }));
}

export const GET: APIRoute<{ ids: number[] }> = ({ props }) =>
  new Response(JSON.stringify(props.ids), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
