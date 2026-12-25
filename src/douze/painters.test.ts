import { describe, expect, it } from 'vitest';

import {
  convexHull,
  glitterDots,
  iceLight,
  iceShards,
  iceTints,
  type RoundedBox,
  slabChains,
  slabLineColor,
  twinkle,
} from './painters';

const square = (x: number, y: number, w = 100, h = 20): RoundedBox => ({
  x,
  y,
  w,
  h,
  radii: [0, 0, 0, 0],
});

describe('convexHull', () => {
  it('keeps the outer points only', () => {
    const hull = convexHull([
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
      [5, 5],
      [5, 0],
    ]);

    expect(hull).toHaveLength(4);
    expect(hull).not.toContainEqual([5, 5]);
  });
});

describe('slabChains', () => {
  it("is a square box's right edge and bottom edge", () => {
    const { right, bottom } = slabChains(square(10, 20));

    expect(right).toEqual([
      [110, 20],
      [110, 40],
    ]);
    expect(bottom).toEqual([
      [110, 40],
      [10, 40],
    ]);
  });

  it('follows rounded corners, from the top-right middle to the bottom-left middle', () => {
    const pill: RoundedBox = { ...square(0, 0), radii: [10, 10, 10, 10] };
    const { right, bottom } = slabChains(pill);
    const [first] = right;
    const last = bottom[bottom.length - 1];

    // 45° on the top-right arc, 135° on the bottom-left one.
    expect(first[0]).toBeCloseTo(90 + 10 * Math.SQRT1_2);
    expect(first[1]).toBeCloseTo(10 - 10 * Math.SQRT1_2);
    expect(last[0]).toBeCloseTo(10 - 10 * Math.SQRT1_2);
    expect(last[1]).toBeCloseTo(10 + 10 * Math.SQRT1_2);
  });

  it('spans the sides of a slab lifted up and to the left', () => {
    // The face 5 px up and left of its resting box: the bottom side runs
    // between the two bottom edges, the right side between the right edges.
    const back = slabChains(square(10, 20));
    const front = slabChains(square(5, 15));
    const right = convexHull([...back.right, ...front.right]);

    expect(right).toEqual(
      expect.arrayContaining([
        [105, 15],
        [105, 35],
        [110, 40],
        [110, 20],
      ]),
    );
    expect(right).toHaveLength(4);
  });
});

describe('slabLineColor', () => {
  it('turns a dark side lighter and a light one darker', () => {
    const lightness = (color: string) =>
      Number(/([\d.]+)%\)$/.exec(color)?.[1]);

    // France's blue: lighter lines; Iceland's red, Lithuania's yellow: darker.
    expect(lightness(slabLineColor('#0641b7'))).toBeGreaterThan(37);
    expect(lightness(slabLineColor('#ee0000'))).toBeLessThan(46);
    expect(lightness(slabLineColor('#fdb913'))).toBeLessThan(53);
    expect(slabLineColor('var(--x)')).toBe('var(--x)');
  });
});

describe('glitter', () => {
  const glitter = {
    type: 'glitter' as const,
    colors: ['#fff', '#0ff'],
    density: 2,
    size: 0.1,
    twinkleMs: 400,
    seed: 7,
  };

  it('scatters the same dots every frame, as many as the area asks', () => {
    const dots = glitterDots(glitter, 400, 40, 40);

    expect(dots).toHaveLength(20);
    expect(glitterDots(glitter, 400, 40, 40)).toEqual(dots);
    dots.forEach((dot) => {
      expect(dot.x).toBeGreaterThanOrEqual(0);
      expect(dot.x).toBeLessThan(400);
      expect(dot.r).toBeGreaterThanOrEqual(0.3 * 4);
      expect(dot.r).toBeLessThanOrEqual(4);
      expect([0, 1]).toContain(dot.color);
    });
  });

  it('twinkles between dim and full, once a period', () => {
    const at = (t: number) => twinkle(0, t, 400);

    expect(at(0)).toBeCloseTo(0.4);
    expect(at(100)).toBeCloseTo(1);
    expect(at(300)).toBeCloseTo(0.2);
    expect(at(400)).toBeCloseTo(at(0));
  });
});

describe('ice shards', () => {
  const ice = {
    type: 'iceShards' as const,
    colors: ['#a6dcef', '#d8f8fc', '#2c5a6e'],
    density: 3,
    length: 1.5,
    grow: 1,
    softness: 0.5,
    shimmerMs: 900,
    seed: 13,
  };

  it('scatters the same shards every frame, a little past the edges', () => {
    const shards = iceShards(ice, 400, 40, 40);

    expect(shards).toHaveLength(30);
    expect(iceShards(ice, 400, 40, 40)).toEqual(shards);
    shards.forEach((shard) => {
      expect(shard.x).toBeGreaterThanOrEqual(-12);
      expect(shard.x).toBeLessThanOrEqual(412);
      expect(shard.length).toBeLessThanOrEqual(60);
      expect(shard.tint).toBeLessThan(iceTints(ice.colors).length);
    });
  });

  it('lights nothing ahead of the front, most just behind it', () => {
    const at = (x: number) => iceLight(x, 200, 0, 40, ice);

    // Ahead of the soft edge (20 px), and behind the tail: nothing.
    expect(at(230).light).toBe(0);
    expect(iceLight(50, 200, 100, 40, ice).light).toBe(0);
    // On the soft edge: partly lit, barely grown.
    expect(at(210).light).toBeGreaterThan(0);
    expect(at(210).light).toBeLessThan(at(195).light);
    expect(at(210).grown).toBeLessThan(0.5);
    // Dimmer far behind the front, full grown.
    expect(at(40).light).toBeLessThan(at(195).light);
    expect(at(40).grown).toBe(1);
  });

  it('turns the ice toward lavender and green, from any colour', () => {
    const [body, light, deep, lavender, green, white] = iceTints(ice.colors);

    expect([body, light, deep]).toEqual(ice.colors);
    expect(lavender).not.toBe(body);
    expect(green).not.toBe(body);
    expect(white).toMatch(/^#[0-9a-f]{6}$/);
    // A colour it can't read stands in for its turns.
    expect(iceTints(['var(--x)'])[3]).toBe('var(--x)');
  });
});
