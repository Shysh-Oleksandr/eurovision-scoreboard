import { describe, expect, it } from 'vitest';

import {
  cropOf,
  fitFraming,
  Framing,
  maxZoom,
  moveBy,
  needsNewCut,
  outputSize,
  PhotoPlace,
  pictureBox,
  Size,
  START,
  zoomTo,
} from './framing';

const place = (w: number, h: number, more?: Partial<PhotoPlace>) => ({
  w,
  h,
  mask: 'none' as const,
  radius: 0,
  ...more,
});
/** A phone's portrait photo, and a place across a design. */
const PHONE: Size = { w: 3000, h: 4000 };
const WIDE = place(1000, 500);
const TALL = place(600, 1200);

/** Nothing of the place is left without the picture. */
const covers = (framing: Framing, picture: Size, p: PhotoPlace) => {
  const { x, y, w, h } = pictureBox(framing, picture, p);

  return x <= 1e-6 && y <= 1e-6 && x + w >= p.w - 1e-6 && y + h >= p.h - 1e-6;
};

describe('where a photo starts', () => {
  it('covers the place, centred, as an image does by itself', () => {
    const box = pictureBox(START, PHONE, WIDE);

    expect(box.w).toBeCloseTo(1000);
    expect(box.h).toBeCloseTo(4000 / 3);
    expect(box.x).toBeCloseTo(0);
    expect(box.y).toBeCloseTo((500 - 4000 / 3) / 2);
  });

  it('shows the whole picture in a place that contains it', () => {
    const logo = place(1000, 500, { fit: 'contain' });
    const box = pictureBox(START, PHONE, logo);

    expect(box).toEqual({ x: 312.5, y: 0, w: 375, h: 500 });
    expect(cropOf(START, PHONE, logo)).toEqual({
      x: 0,
      y: 0,
      w: 3000,
      h: 4000,
    });
  });
});

describe('moving', () => {
  it('follows the pointer', () => {
    const moved = moveBy(START, PHONE, WIDE, 0, 100);

    expect(pictureBox(moved, PHONE, WIDE).y).toBeCloseTo(
      pictureBox(START, PHONE, WIDE).y + 100,
    );
  });

  it('stops at the edges of the picture', () => {
    [
      [9999, 9999],
      [-9999, -9999],
    ].forEach(([dx, dy]) => {
      const moved = moveBy({ ...START, zoom: 2 }, PHONE, WIDE, dx, dy);

      expect(covers(moved, PHONE, WIDE)).toBe(true);
    });
    expect(moveBy(START, PHONE, WIDE, 50, 0)).toEqual(START);
  });
});

describe('zooming', () => {
  it('goes until a pixel is a pixel, and never less than 3×', () => {
    expect(maxZoom({ w: 8000, h: 6000 }, WIDE)).toBeCloseTo(8);
    expect(maxZoom(PHONE, WIDE)).toBeCloseTo(3);
    expect(maxZoom({ w: 200, h: 200 }, WIDE)).toBe(3);
    expect(maxZoom({ w: 40000, h: 40000 }, WIDE)).toBe(10);
  });

  it('keeps what is under the pointer there', () => {
    const at = { x: 700, y: 300 };
    const before = pictureBox(START, PHONE, WIDE);
    const after = pictureBox(zoomTo(START, PHONE, WIDE, 2, at), PHONE, WIDE);

    expect((at.x - after.x) / after.w).toBeCloseTo(
      (at.x - before.x) / before.w,
    );
    expect((at.y - after.y) / after.h).toBeCloseTo(
      (at.y - before.y) / before.h,
    );
  });

  it('stays between its limits and leaves no gap on the way out', () => {
    const corner = moveBy({ ...START, zoom: 3 }, PHONE, WIDE, 9999, 9999);
    const out = zoomTo(corner, PHONE, WIDE, 0.2);

    expect(out.zoom).toBe(1);
    expect(covers(out, PHONE, WIDE)).toBe(true);
    expect(zoomTo(START, PHONE, WIDE, 99).zoom).toBeCloseTo(3);
  });
});

describe('another place', () => {
  const face = { x: 0.4, y: 0.3, zoom: 2 };

  it('keeps the point and the zoom where they fit', () => {
    expect(fitFraming(face, PHONE, WIDE)).toEqual(face);
    expect(fitFraming(face, PHONE, TALL)).toEqual(face);
  });

  it('moves as little as it has to where they do not', () => {
    const top = { x: 0.5, y: 0.1, zoom: 1 };
    const fitted = fitFraming(top, PHONE, TALL);

    expect(fitted).toEqual({ x: 0.5, y: 0.5, zoom: 1 });
    expect(covers(fitted, PHONE, TALL)).toBe(true);
    expect(fitFraming({ ...face, zoom: 9 }, PHONE, WIDE).zoom).toBeCloseTo(3);
  });

  it('asks for a new cut only when the picture would not do', () => {
    expect(needsNewCut(WIDE, TALL)).toBe(true);
    expect(needsNewCut(WIDE, place(500, 250))).toBe(false);
    expect(needsNewCut(WIDE, place(999, 500))).toBe(false);
    expect(needsNewCut(WIDE, place(2000, 1000))).toBe(true);
  });
});

describe('what is stored', () => {
  it('is the part in the place, in the picture’s pixels', () => {
    const crop = cropOf(START, PHONE, WIDE);

    expect(crop.x).toBeCloseTo(0);
    expect(crop.w).toBeCloseTo(3000);
    expect(crop.h).toBeCloseTo(1500);
    expect(crop.y).toBeCloseTo(1250);
  });

  it('has at most twice the place’s size', () => {
    expect(outputSize(START, PHONE, WIDE)).toEqual({ w: 2000, h: 1000 });
  });

  it('is never larger than what was cut out', () => {
    expect(outputSize(START, { w: 400, h: 400 }, WIDE)).toEqual({
      w: 400,
      h: 200,
    });
    expect(outputSize({ ...START, zoom: 3 }, PHONE, WIDE)).toEqual({
      w: 1000,
      h: 500,
    });
  });

  it('fits a phone’s canvas', () => {
    const { w, h } = outputSize(
      START,
      { w: 20000, h: 20000 },
      place(4000, 4000),
    );

    expect(w * h).toBeLessThanOrEqual(12.1e6);
    expect(w).toBe(h);
  });
});
