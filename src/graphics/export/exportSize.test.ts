import { describe, expect, it } from 'vitest';

import {
  cappedExportScale,
  EXPORT_CAP_LEVEL_KEY,
  raiseExportCapLevel,
  readExportCapLevel,
  TOUCH_EXPORT_PIXELS_BY_LEVEL,
} from './exportSize';

const CAP = 8_000_000;

describe('cappedExportScale', () => {
  it('keeps the scale when the image fits', () => {
    expect(cappedExportScale(1200, 630, 2, CAP)).toBe(2);
    expect(cappedExportScale(1080, 1350, 2, CAP)).toBe(2);
  });

  it('lowers the scale of an export that would pass the cap', () => {
    // The reports' iPhone deaths: 6708 × 4074 and 4221 × 3690.
    for (const [w, h, s] of [
      [2236, 1358, 3],
      [1407, 1230, 3],
      [1730, 1384, 2],
    ]) {
      const scale = cappedExportScale(w, h, s, CAP);

      expect(scale).toBeLessThan(s);
      expect(w * scale * h * scale).toBeLessThanOrEqual(CAP);
      // As close to the cap as a hundredth allows.
      expect(w * (scale + 0.01) * h * (scale + 0.01)).toBeGreaterThan(CAP);
    }
  });

  it('never goes below the design size unless asked', () => {
    expect(cappedExportScale(4000, 4000, 2, CAP)).toBe(1);
    expect(cappedExportScale(4000, 4000, 0.5, CAP)).toBe(0.5);
  });

  it('does nothing without a cap (desktop)', () => {
    expect(cappedExportScale(2236, 1358, 3, null)).toBe(3);
  });
});

describe('export cap level', () => {
  const memory = (initial: Record<string, string> = {}) => {
    const data = new Map(Object.entries(initial));

    return {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
    };
  };

  it('drops a level per export that ended the app, down to the last', () => {
    const storage = memory();

    expect(readExportCapLevel(storage)).toBe(0);
    expect(raiseExportCapLevel(storage)).toBe(1);
    expect(raiseExportCapLevel(storage)).toBe(2);
    expect(raiseExportCapLevel(storage)).toBe(2);
    expect(readExportCapLevel(storage)).toBe(2);
  });

  it('reads a broken value as no level', () => {
    expect(readExportCapLevel(memory({ [EXPORT_CAP_LEVEL_KEY]: 'x' }))).toBe(0);
    expect(readExportCapLevel(memory({ [EXPORT_CAP_LEVEL_KEY]: '9' }))).toBe(2);
    expect(readExportCapLevel(null)).toBe(0);
  });

  it("fits the Redmi's 1080 × 1350 @2 under the lower caps", () => {
    const [, four, two] = TOUCH_EXPORT_PIXELS_BY_LEVEL;

    expect(cappedExportScale(1080, 1350, 2, four)).toBe(1.65);
    expect(cappedExportScale(1080, 1350, 2, two)).toBe(1.17);
  });
});
