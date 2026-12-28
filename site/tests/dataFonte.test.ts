import { expect, it } from 'vitest';
import { mesCurto } from '../src/lib/ficha';
it('data de acesso como numa referência', () => {
  expect(mesCurto('2026-12')).toBe('dez. 2026');
  expect(mesCurto('2027-05')).toBe('maio 2027');
});
