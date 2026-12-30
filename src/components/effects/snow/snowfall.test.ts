import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  backBands,
  flakeCount,
  nearBands,
  startSnowfall,
  sweepPushes,
} from './snowfall';

const DESKTOP = 1440 * 900;
const PHONE = 390 * 844;

const total = (intensity: number, area: number) =>
  [...backBands(intensity), ...nearBands(intensity)].reduce(
    (sum, band) => sum + flakeCount(band, area, band.soft ? 6 : 0),
    0,
  );

describe('snowfall bands', () => {
  it('adds flakes up to 7 without making them fall faster', () => {
    expect(total(7, DESKTOP)).toBeGreaterThan(total(1, DESKTOP));
    expect(backBands(1).map((band) => band.speed)).toEqual(
      backBands(7).map((band) => band.speed),
    );
    expect(nearBands(1)[0].speed).toEqual(nearBands(7)[0].speed);
  });

  it('makes 7 as heavy as the old maximum', () => {
    // 10 on the old slider: 260 far, 94 middle and 22 near flakes.
    expect(total(7, DESKTOP)).toBe(376);
  });

  it('turns 8–10 into a blizzard: more flakes, falling faster', () => {
    expect(total(10, DESKTOP)).toBeGreaterThan(total(7, DESKTOP) * 1.8);
    for (const [stormy, steady] of [
      [backBands(10)[0], backBands(7)[0]],
      [backBands(10)[1], backBands(7)[1]],
      [nearBands(10)[0], nearBands(7)[0]],
    ]) {
      expect(stormy.speed[1]).toBeGreaterThan(steady.speed[1] * 1.7);
      expect(stormy.wind[1]).toBeGreaterThan(steady.wind[1]);
    }
  });

  it('orders the bands from far to near: bigger flakes fall faster', () => {
    const [far, middle] = backBands(5);
    const [near] = nearBands(5);

    expect(far.radius[1]).toBeLessThanOrEqual(middle.radius[1]);
    expect(middle.radius[1]).toBeLessThan(near.radius[0] + 1);
    expect(far.speed[1]).toBeLessThan(middle.speed[1]);
    expect(middle.speed[1]).toBeLessThan(near.speed[1]);
  });

  it('scales with the screen, keeping a few near flakes on phones', () => {
    const [near] = nearBands(5);

    expect(flakeCount(near, PHONE, 6)).toBe(6);
    expect(flakeCount(near, DESKTOP, 6)).toBe(near.count);
    expect(flakeCount(backBands(5)[0], PHONE)).toBeLessThan(
      flakeCount(backBands(5)[0], DESKTOP),
    );
  });
});

describe('sweepPushes', () => {
  // A 300 × 40 row climbing 400px straight up.
  const from = { left: 100, top: 500, width: 300, height: 40 };
  const to = { left: 100, top: 100, width: 300, height: 40 };
  const pushOf = sweepPushes(from, to)!;

  it('carries the flakes on the path up with the row', () => {
    const push = pushOf(250, 300);

    expect(push).not.toBeNull();
    expect(push!.y).toBeLessThan(-1);
  });

  it('pushes flakes beside the path aside, and fewer farther out', () => {
    const left = pushOf(60, 300)!;
    const right = pushOf(440, 300)!;
    const farther = pushOf(30, 300)!;

    expect(left.x).toBeLessThan(0);
    expect(right.x).toBeGreaterThan(0);
    expect(Math.hypot(farther.x, farther.y)).toBeLessThan(
      Math.hypot(left.x, left.y),
    );
  });

  it('leaves flakes out of reach and rows that stay put alone', () => {
    expect(pushOf(900, 300)).toBeNull();
    expect(pushOf(250, 800)).toBeNull();
    expect(sweepPushes(from, from)).toBeNull();
  });
});

describe('startSnowfall', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        'setTimeout',
        'clearTimeout',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'performance',
      ],
    });
    // jsdom has no canvas; the loop runs without one.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const framesInASecond = (maxFps?: number) => {
    const frames = vi.spyOn(window, 'requestAnimationFrame');
    const snow = startSnowfall(
      document.createElement('canvas'),
      document.createElement('canvas'),
      5,
      maxFps,
    );

    vi.advanceTimersByTime(1000);
    snow.destroy();

    const count = frames.mock.calls.length;

    vi.advanceTimersByTime(1000);
    // Nothing is left running, a sleeping frame included.
    expect(frames.mock.calls.length).toBe(count);

    return count;
  };

  it('draws on every frame by default', () => {
    expect(framesInASecond()).toBeGreaterThan(55);
  });

  it('asks for no more frames than its cap (the Android app)', () => {
    const count = framesInASecond(30);

    expect(count).toBeGreaterThan(20);
    expect(count).toBeLessThanOrEqual(31);
  });
});
