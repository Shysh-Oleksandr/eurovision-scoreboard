import { describe, expect, it } from 'vitest';

import { buildSnowCap, hashSeed } from './snowCapPath';

const modal = {
  width: 1008,
  radius: 14,
  depth: 15,
  lip: 5,
  seed: hashSeed('modal:setup'),
};

const numbersIn = (path: string) =>
  (path.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

describe('buildSnowCap', () => {
  it('draws the same snow for the same seed', () => {
    expect(buildSnowCap(modal)).toEqual(buildSnowCap(modal));
  });

  it('draws different snow for different surfaces', () => {
    const other = buildSnowCap({ ...modal, seed: hashSeed('modal:stats') });

    expect(other?.shape).not.toEqual(buildSnowCap(modal)?.shape);
  });

  it('stays within the box and its SVG', () => {
    for (const name of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const cap = buildSnowCap({ ...modal, seed: hashSeed(name) });

      expect(cap).not.toBeNull();
      const values = numbersIn(cap!.shape);

      expect(values.every(Number.isFinite)).toBe(true);
      const xs = values.filter((_, i) => i % 2 === 0);
      const ys = values.filter((_, i) => i % 2 === 1);

      // Bézier handles may overshoot a little past the drift's ends.
      expect(Math.min(...xs)).toBeGreaterThan(-4);
      expect(Math.max(...xs)).toBeLessThan(modal.width + 4);
      expect(Math.min(...ys)).toBeGreaterThan(-cap!.top);
      expect(Math.max(...ys)).toBeLessThan(cap!.height - cap!.top);
    }
  });

  it('draws one drift when asked, covering about the share given', () => {
    const cap = buildSnowCap({
      width: 600,
      radius: 12,
      depth: 8,
      lip: 3,
      seed: 7,
      segments: 1,
      coverage: [0.4, 0.4],
    });
    const moves = cap!.shape.match(/M/g) ?? [];
    const xs = numbersIn(cap!.shape).filter((_, i) => i % 2 === 0);

    expect(moves).toHaveLength(1);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(600 * 0.38);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(600 * 0.42);
  });

  it('draws nothing on a box too small to hold snow', () => {
    expect(buildSnowCap({ ...modal, width: 4 })).toBeNull();
    expect(buildSnowCap({ ...modal, depth: 0 })).toBeNull();
  });
});
