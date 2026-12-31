import { describe, expect, it } from 'vitest';

import type { DouzeLayer } from './model';
import {
  type AnchorRects,
  bleedPastClip,
  bleedUnderCovers,
  easingFunction,
  fillKeyframes,
  flagLeavesGap,
  liesOnFlag,
  resolveBox,
  resolveOrigin,
  toWebKeyframes,
  toWindowKeyframes,
  transformSampler,
} from './timeline';

const anchors: AnchorRects = {
  row: { x: 40, y: 10, w: 400, h: 40 },
  flag: { x: 40, y: 10, w: 50, h: 40 },
  lastPoints: { x: 330, y: 10, w: 36, h: 40 },
  total: { x: 366, y: 10, w: 74, h: 40 },
};

const rect = (overrides: Partial<DouzeLayer> = {}): DouzeLayer =>
  ({
    id: 'test',
    kind: 'rect',
    fill: '#fff',
    box: { anchor: 'row' },
    keyframes: [],
    ...overrides,
  } as DouzeLayer);

describe('bleedPastClip', () => {
  const row = anchors.row!;

  it('reaches past the clip on the sides the two share', () => {
    expect(bleedPastClip(row, row, 0.5)).toEqual({
      top: 0.5,
      right: 0.5,
      bottom: 0.5,
      left: 0.5,
    });
    // The 12 box: as tall as the row, but not at its ends.
    expect(bleedPastClip(anchors.lastPoints!, row, 0.5)).toEqual({
      top: 0.5,
      right: 0,
      bottom: 0.5,
      left: 0,
    });
  });

  it('makes up for a clip put on whole pixels', () => {
    const clip = { ...row, w: row.w + 0.3 };

    expect(bleedPastClip(row, clip, 0.5).right).toBeCloseTo(0.8);
  });
});

describe('bleedUnderCovers', () => {
  it('reaches under a part that starts where the copy ends', () => {
    // The total starts at the 12 box's right edge.
    expect(
      bleedUnderCovers(anchors.lastPoints!, [anchors.total, undefined], 1),
    ).toEqual({ left: 0, right: 1 });
    expect(bleedUnderCovers(anchors.lastPoints!, [anchors.flag], 1)).toEqual({
      left: 0,
      right: 0,
    });
  });
});

describe('resolveBox', () => {
  it('places a box by shares of its anchor plus row heights', () => {
    expect(
      resolveBox({ anchor: 'row', x: 0.5, w: 0.1, y: -0.5, h: 2 }, anchors),
    ).toEqual({ x: 240, y: -10, w: 40, h: 80 });
    expect(
      resolveBox({ anchor: 'flag', x: 1, xRh: -1, wRh: 2 }, anchors),
    ).toEqual({ x: 50, y: 10, w: 80, h: 40 });
  });

  it('can take its vertical extent from another anchor', () => {
    const flagOnly = { ...anchors, flag: { x: 44, y: 18, w: 30, h: 24 } };

    expect(
      resolveBox({ anchor: 'flag', anchorY: 'row', y: -0.5, h: 2 }, flagOnly),
    ).toEqual({ x: 44, y: -10, w: 30, h: 80 });
  });

  it("can start at a part's edge and keep its right edge", () => {
    expect(
      resolveBox(
        { anchor: 'row', left: { on: 'flag', at: 'right', offsetRh: -0.1 } },
        anchors,
      ),
    ).toEqual({ x: 86, y: 10, w: 354, h: 40 });
    // No flag on the row: from the row's own left edge.
    expect(
      resolveBox({ anchor: 'row', left: { on: 'name', at: 'right' } }, anchors),
    ).toEqual({ x: 40, y: 10, w: 400, h: 40 });
  });

  it('takes a share of the way between two parts', () => {
    const between = (share: number) =>
      resolveBox(
        {
          anchor: 'row',
          left: {
            on: 'flag',
            at: 'right',
            toward: { on: 'row', at: 'right' },
            share,
          },
        },
        anchors,
      );

    // The flag's edge at 90, the row's end at 440.
    expect(between(0)?.x).toBe(90);
    expect(between(0.5)).toEqual({ x: 265, y: 10, w: 175, h: 40 });
    expect(between(1)?.x).toBe(440);
  });

  it('skips layers whose part is not on the row', () => {
    expect(resolveBox({ anchor: 'name' }, anchors)).toBeNull();
  });
});

describe('fillKeyframes', () => {
  it('interpolates a property between the keyframes that set it', () => {
    const frames = fillKeyframes([
      { t: 100, x: 0.2 },
      { t: 0, opacity: 0 },
      { t: 200, opacity: 1 },
      { t: 300, x: 0.6 },
    ]);

    expect(frames.map((f) => [f.t, f.opacity, f.x])).toEqual([
      [0, 0, 0.2],
      [100, 0.5, 0.2],
      [200, 1, 0.4],
      [300, 1, 0.6],
    ]);
  });

  it('holds values that are not numbers', () => {
    const frames = fillKeyframes([
      { t: 0, x: { on: 'total' } },
      { t: 100, opacity: 0.5 },
      { t: 200, x: 0.5 },
    ]);

    expect(frames[1].x).toEqual({ on: 'total' });
  });
});

describe('toWebKeyframes', () => {
  it('holds the first and last values over the whole duration', () => {
    const web = toWebKeyframes(
      rect({
        keyframes: [
          { t: 500, opacity: 0, ease: 'ease-in' },
          { t: 750, opacity: 1 },
        ],
      }),
      anchors.row!,
      anchors,
      1000,
    );

    expect(web.map((k) => [k.offset, k.opacity, k.easing])).toEqual([
      [0, 0, 'linear'],
      [0.5, 0, 'ease-in'],
      [0.75, 1, 'linear'],
      [1, 1, 'linear'],
    ]);
  });

  it('moves in row widths or against a part, and interpolates between them', () => {
    const box = resolveBox({ anchor: 'lastPoints' }, anchors)!;
    const web = toWebKeyframes(
      rect({
        keyframes: [
          { t: 0, x: 0.25 },
          { t: 100, x: { on: 'total', at: 'centre', align: 'centre' } },
          { t: 150, opacity: 1 },
          { t: 200, x: { on: 'row', at: 'right' } },
          {
            t: 300,
            x: { on: 'total', at: 'left', align: 'right', offset: 0.1 },
          },
        ],
      }),
      box,
      anchors,
      300,
    );

    expect(web.map((k) => k.transform)).toEqual([
      'translate(100px, 0px) rotate(0deg) scale(1, 1)',
      // total centre 403 − box centre 348
      'translate(55px, 0px) rotate(0deg) scale(1, 1)',
      // halfway between 55 and 110
      'translate(82.5px, 0px) rotate(0deg) scale(1, 1)',
      // row right edge 440 − box left 330
      'translate(110px, 0px) rotate(0deg) scale(1, 1)',
      // total left 366 − box right 366 + 0.1 × 400
      'translate(40px, 0px) rotate(0deg) scale(1, 1)',
    ]);
  });

  it('clips a window on the clip box that stays put while the layer moves', () => {
    const layer = rect({
      clipTo: 'row',
      keyframes: [
        { t: 0, x: -0.5, windowLeft: 0.3, windowRight: 0.7 },
        { t: 100, windowRight: 0 },
        { t: 200, x: 0.2, windowLeft: 1 },
      ],
    });

    expect(toWindowKeyframes(layer, 200).map((k) => k.clipPath)).toEqual([
      'inset(-100% 70% -100% 30%)',
      'inset(-100% 0% -100% 65%)',
      'inset(-100% 0% -100% 100%)',
    ]);
    expect(toWindowKeyframes({ ...layer, clipTo: undefined }, 200)).toEqual([]);
  });

  it('turns reveal into a clip from the chosen side', () => {
    const web = toWebKeyframes(
      rect({
        revealFrom: 'right',
        keyframes: [
          { t: 0, reveal: 0.25 },
          { t: 100, reveal: 1 },
        ],
      }),
      anchors.row!,
      anchors,
      100,
    );

    expect(web.map((k) => k.clipPath)).toEqual([
      'inset(0 0 0 75%)',
      'inset(0 0 0 0%)',
    ]);
  });

  it('reveals up to an edge in the row, the same line on every layer', () => {
    const keyframes = [
      { t: 0, revealX: { on: 'flag', at: 'right' } as const },
      { t: 100, revealX: { on: 'total', at: 'left' } as const },
    ];
    // A box narrower and lower than the row: the clip still spans the
    // row's height and starts at its left edge, with a round end.
    const box = { x: 100, y: 18, w: 200, h: 24 };
    const web = toWebKeyframes(
      rect({ revealEdge: 'round', keyframes }),
      box,
      anchors,
      100,
    );

    // Edge at the flag's right edge (90), then the total's left (366).
    expect(web.map((k) => k.clipPath)).toEqual([
      'inset(-8px 210px -8px -60px round 0 20px 20px 0)',
      'inset(-8px -66px -8px -60px round 0 20px 20px 0)',
    ]);

    const whole = toWebKeyframes(
      rect({ keyframes }),
      anchors.row!,
      anchors,
      100,
    );

    expect(whole[0].clipPath).toBe(
      'inset(0px 350px 0px 0px round 0 0px 0px 0)',
    );

    // Row heights past the row's end (a round edge clear of its corners).
    const past = toWebKeyframes(
      rect({
        revealEdge: 'round',
        keyframes: [
          { t: 0, revealX: { on: 'row', at: 'right', offsetRh: 0.6 } },
        ],
      }),
      anchors.row!,
      anchors,
      100,
    );

    expect(past[0].clipPath).toBe(
      'inset(0px -24px 0px 0px round 0 20px 20px 0)',
    );
  });

  it('leaves what a clipped layer reaches past the row to its clip', () => {
    const [frame] = toWebKeyframes(
      rect({ clipTo: 'row', keyframes: [{ t: 0, revealX: 0.5 }] }),
      anchors.row!,
      anchors,
      100,
      0.5,
    );

    expect(frame.clipPath).toBe(
      'inset(-0.5px 200px -0.5px -0.5px round 0 0px 0px 0)',
    );
  });

  it("cuts the real row only along a part layer's moving edge", () => {
    // The row may draw past its box (a 12 box taller than the row): its
    // other sides are a row height out, and so is the edge at rest.
    const web = toWebKeyframes(
      {
        id: 'row',
        kind: 'part',
        part: 'row',
        box: { anchor: 'row' },
        revealFrom: 'right',
        keyframes: [
          { t: 0, revealX: { on: 'row', at: 'left', offsetRh: -1 } },
          { t: 100, revealX: 0.5 },
        ],
      },
      anchors.row!,
      anchors,
      100,
    );

    expect(web.map((k) => k.clipPath)).toEqual([
      'inset(-40px -40px -40px -40px round 0px 0 0 0px)',
      'inset(-40px -40px -40px 200px round 0px 0 0 0px)',
    ]);
  });

  it('shows a layer between two edges with revealLeftX', () => {
    // In behind one sweep (revealX), out behind the next (revealLeftX).
    const web = toWebKeyframes(
      rect({
        keyframes: [
          { t: 0, revealX: 0, revealLeftX: { on: 'row', at: 'left' } },
          { t: 50, revealX: { on: 'row', at: 'right' }, revealLeftX: 0 },
          { t: 100, revealX: 1, revealLeftX: 0.5 },
        ],
      }),
      anchors.row!,
      anchors,
      100,
    );

    expect(web.map((k) => k.clipPath)).toEqual([
      'inset(0px 400px 0px 0px round 0 0px 0px 0)',
      'inset(0px 0px 0px 0px round 0 0px 0px 0)',
      'inset(0px 0px 0px 200px round 0 0px 0px 0)',
    ]);

    // Without it, the window starts at the row's left edge as before.
    const plain = toWebKeyframes(
      rect({ keyframes: [{ t: 0, revealX: 0.5 }] }),
      anchors.row!,
      anchors,
      100,
    );

    expect(plain[0].clipPath).toBe(
      'inset(0px 200px 0px 0px round 0 0px 0px 0)',
    );
  });
});

describe('easingFunction', () => {
  it('plays a keyframe ease as the browser does', () => {
    expect(easingFunction()(0.3)).toBeCloseTo(0.3);
    expect(easingFunction('linear')(0.7)).toBeCloseTo(0.7);
    // ease-in starts slow, ease-out fast; both reach the ends.
    expect(easingFunction('ease-in')(0.5)).toBeLessThan(0.5);
    expect(easingFunction('ease-out')(0.5)).toBeGreaterThan(0.5);
    expect(easingFunction('cubic-bezier(0.42, 0, 0.58, 1)')(0.5)).toBeCloseTo(
      0.5,
      4,
    );
    expect(easingFunction('cubic-bezier(0, 0, 1, 1)')(0.25)).toBeCloseTo(
      0.25,
      4,
    );
    expect(easingFunction('ease')(0)).toBe(0);
    expect(easingFunction('ease')(1)).toBe(1);
  });

  it('jumps on steps', () => {
    const end = easingFunction('steps(1, end)');

    expect(end(0.99)).toBe(0);
    expect(end(1)).toBe(1);
    expect(easingFunction('steps(4)')(0.5)).toBe(0.5);
    expect(easingFunction('steps(2, start)')(0.1)).toBe(0.5);
  });
});

describe('resolveOrigin', () => {
  const box = { x: 40, y: 10, w: 400, h: 40 };

  it('turns a transform-origin into a point, shares of the box by default', () => {
    expect(resolveOrigin(undefined, box)).toEqual({ x: 240, y: 30 });
    // 2021's vanishing point, far below and right of the row.
    expect(resolveOrigin('170% 460%', box)).toEqual({ x: 720, y: 194 });
    expect(resolveOrigin('left bottom', box)).toEqual({ x: 40, y: 50 });
    expect(resolveOrigin('12px 4px', box)).toEqual({ x: 52, y: 14 });
  });
});

describe('transformSampler', () => {
  it('samples a layer where its Web Animation has it, eases and placements included', () => {
    const sample = transformSampler(
      rect({
        keyframes: [
          { t: 0, scale: 1, x: 0, y: 0, ease: 'ease-in' },
          // 0.5 row heights left of the row's own left edge, a row height up.
          { t: 100, scale: 1.2, x: { on: 'row', offsetRh: -0.5 }, y: -1 },
          { t: 200, scale: 1 },
        ],
      }),
      anchors.row!,
      anchors,
    );

    expect(sample(-10)).toEqual({ tx: 0, ty: 0, sx: 1, sy: 1, opacity: 1 });
    expect(sample(100)).toMatchObject({ tx: -20, ty: -40, sx: 1.2, sy: 1.2 });

    const eased = easingFunction('ease-in')(0.5);

    expect(sample(50).tx).toBeCloseTo(-20 * eased);
    expect(sample(50).sx).toBeCloseTo(1 + 0.2 * eased);
    // Held after the last keyframe (x and y hold their last values).
    expect(sample(500)).toMatchObject({ tx: -20, ty: -40, sx: 1, sy: 1 });
  });
});

describe('a fill beside the flag', () => {
  const row = { x: 40, y: 0, w: 400, h: 40 };
  const big = { row, flag: { x: 40, y: 0, w: 50, h: 40 } };
  const small = { row, flag: { x: 45, y: 8.5, w: 34, h: 23 } };
  const from = (parts: typeof big) =>
    resolveBox({ anchor: 'row', left: { on: 'flag', at: 'fill' } }, parts)?.x;

  it('starts at the edge of a flag that fills the row', () => {
    expect(flagLeavesGap(big)).toBe(false);
    expect(from(big)).toBe(90);
  });

  it('starts at the row’s left edge when the row shows round the flag', () => {
    // It used to start at the small flag's edge, leaving the row's own
    // colour round the flag.
    expect(flagLeavesGap(small)).toBe(true);
    expect(from(small)).toBe(40);
  });

  it('counts a 12 box over the flag as the flag, not one beside the total', () => {
    expect(liesOnFlag('lastPoints', { ...small, lastPoints: small.flag })).toBe(
      true,
    );
    expect(
      liesOnFlag('lastPoints', {
        ...small,
        lastPoints: { x: 330, y: 0, w: 36, h: 40 },
      }),
    ).toBe(false);
  });
});
