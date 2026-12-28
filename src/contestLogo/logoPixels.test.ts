import { describe, expect, it } from 'vitest';

import { drawnBounds, fitSide } from './logoPixels';
import { LogoError, prepareLogo, sizedSvg } from './prepareLogo';

const canvas = (width: number, height: number, drawn: [number, number][]) => {
  const rgba = new Uint8ClampedArray(width * height * 4);

  drawn.forEach(([x, y]) => {
    rgba[(y * width + x) * 4 + 3] = 255;
  });

  return drawnBounds(rgba, width, height);
};

describe('drawnBounds', () => {
  it('cuts off the empty margins on every side', () => {
    expect(
      canvas(10, 8, [
        [3, 2],
        [6, 5],
      ]),
    ).toEqual({ x: 3, y: 2, width: 4, height: 4 });
    expect(canvas(3, 3, [[0, 0]])).toEqual({ x: 0, y: 0, width: 1, height: 1 });
  });

  it('is null for an empty image', () => {
    expect(canvas(4, 4, [])).toBeNull();
  });
});

describe('fitSide', () => {
  it('scales down, never up', () => {
    expect(fitSide(4000, 1000, 1024)).toEqual({ width: 1024, height: 256 });
    expect(fitSide(300, 100, 1024)).toEqual({ width: 300, height: 100 });
    expect(fitSide(5000, 1, 100)).toEqual({ width: 100, height: 1 });
  });
});

describe('sizedSvg', () => {
  const attributes = (svg: string) => {
    const root = new DOMParser().parseFromString(
      sizedSvg(svg)!,
      'image/svg+xml',
    ).documentElement;

    return ['width', 'height', 'viewBox'].map((name) =>
      root.getAttribute(name),
    );
  };
  const xmlns = 'xmlns="http://www.w3.org/2000/svg"';

  it('gives an SVG without a size the one of its viewBox', () => {
    expect(attributes(`<svg ${xmlns} viewBox="0 0 200 100"/>`)).toEqual([
      '1024',
      '512',
      '0 0 200 100',
    ]);
    expect(
      attributes(
        `<svg ${xmlns} width="100%" height="100%" viewBox="0,0,50,100"/>`,
      ),
    ).toEqual(['512', '1024', '0,0,50,100']);
  });

  it('makes one with only a size scale', () => {
    expect(attributes(`<svg ${xmlns} width="64px" height="32"/>`)).toEqual([
      '1024',
      '512',
      '0 0 64 32',
    ]);
  });

  it('is null without any size, or when it isn’t an SVG', () => {
    expect(sizedSvg(`<svg ${xmlns}/>`)).toBeNull();
    expect(sizedSvg('<html/>')).toBeNull();
    expect(sizedSvg('not xml')).toBeNull();
  });
});

describe('prepareLogo', () => {
  const problem = (file: Blob) =>
    prepareLogo(file).then(
      () => null,
      (e: LogoError) => e.problem,
    );

  it('says what is wrong with a file', async () => {
    expect(await problem(new File(['x'], 'a.gif', { type: 'image/gif' }))).toBe(
      'type',
    );
    expect(
      await problem(
        new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'a.png', {
          type: 'image/png',
        }),
      ),
    ).toBe('size');
    expect(
      await problem(new File(['x'], 'a.svg', { type: 'image/svg+xml' })),
    ).toBe('unreadable');
  });
});
