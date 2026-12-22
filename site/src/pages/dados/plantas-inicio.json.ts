// Resumo enxuto das curadas para a legenda do início (só o que a legenda mostra e o filtro
// UF + bioma precisa), na mesma ordem de curadas.json (valor para a fauna).
import curadas from '../../../dados/curadas.json';
import type { PlantaInicio, PlantaResumo } from '../../lib/tipos';

export function GET() {
  const enxuto: PlantaInicio[] = (curadas as PlantaResumo[]).map((p) => ({
    slug: p.slug,
    popular: p.popular,
    cientifico: p.cientifico,
    foto: p.foto ? { url: p.foto.url, autor: p.foto.autor, licenca: p.foto.licenca, origem: p.foto.origem } : null,
    estados: p.estados,
    biomas: p.biomas,
  }));
  return new Response(JSON.stringify(enxuto), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
