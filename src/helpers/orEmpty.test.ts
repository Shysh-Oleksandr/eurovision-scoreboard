import { expect, it } from 'vitest';

import { orEmpty } from './orEmpty';

it('gives a null list as the same empty one, and a list as it is', () => {
  const list = [1];

  expect(orEmpty(null)).toEqual([]);
  expect(orEmpty(null)).toBe(orEmpty(undefined));
  expect(orEmpty(list)).toBe(list);
});
