import { describe, expect, it } from 'vitest';

import { createStore } from 'zustand/vanilla';

import { changedKeys, createStoreTrail } from './storeUpdateTrail';

describe('changedKeys', () => {
  it('lists the keys whose values changed', () => {
    const shared = { a: 1 };

    expect(
      changedKeys({ x: shared, y: 2, z: 3 }, { x: shared, y: 1, z: 3 }),
    ).toBe('y');
  });
});

describe('createStoreTrail', () => {
  it('keeps the latest writes with times relative to the last one', () => {
    let t = 0;
    const trail = createStoreTrail(() => t, 2);
    const store = createStore(() => ({ a: 0, b: 0 }));

    trail.watch('s', store);
    t = 10;
    store.setState({ a: 1 });
    t = 15;
    store.setState({ b: 1 });
    t = 40;
    store.setState({ a: 2, b: 2 });

    expect(trail.read()).toEqual([
      [-25, 's', 'b'],
      [0, 's', 'a,b'],
    ]);
  });
});
