import { expect, it } from 'vitest';
import { indiceDeNomes, nomeDigitado } from '../src/lib/nomeBusca';

const indice = indiceDeNomes([
  { slug: 'inga', nome: 'ingá', especies: [1, 2, 3] },
  { slug: 'pau-d-arco', nome: "pau-d'arco", especies: [1, 2, 3] },
]);

it('acha a página do nome digitado inteiro', () => {
  for (const t of ['ingá', 'INGA', ' ingás ']) expect(nomeDigitado(t, indice)).toEqual(['inga', 'ingá', 3]);
  for (const t of ["pau d'arco", 'pau-d\u2019arco']) expect(nomeDigitado(t, indice)?.[0]).toBe('pau-d-arco');
  for (const t of ['ing', 'ingá cipó', '', 'constructor']) expect(nomeDigitado(t, indice)).toBeNull();
});
