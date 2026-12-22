// Malha dos municípios de cada UF (dados/malhas/<UF>.json), copiada no build. O início baixa só a do
// estado em que a pessoa entra no mapa (scripts/mapaInterativo.ts). estados.json vai dentro do HTML.
import type { APIRoute } from 'astro';

const arquivos = import.meta.glob<{ default: unknown }>('../../../../dados/malhas/[A-Z][A-Z].json', { eager: true });

export function getStaticPaths() {
  return Object.entries(arquivos).map(([caminho, mod]) => ({
    params: { uf: caminho.slice(-7, -5) },
    props: { malha: mod.default },
  }));
}

export const GET: APIRoute<{ malha: unknown }> = ({ props }) =>
  new Response(JSON.stringify(props.malha), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
