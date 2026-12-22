// Lista completa das curadas (PlantaResumo) para /onde/: as camadas precisam de porte, luz,
// vaso/chão, fauna, pets e calçada. Uma só requisição (~16 KB com gzip), na ordem da fauna.
import curadas from '../../../dados/curadas.json';
import type { PlantaResumo } from '../../lib/tipos';

export function GET() {
  return new Response(JSON.stringify(curadas as PlantaResumo[]), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
