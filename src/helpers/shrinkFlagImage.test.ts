import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MAX_FLAG_SIDE, shrinkFlagImage } from './shrinkFlagImage';

const KB = 1024;
const file = (name: string, type: string, size = 300 * KB) =>
  new File([new Uint8Array(size)], name, { type });

/** What the canvas gives back per type; a missing type falls back to PNG. */
let encoded: Record<string, number>;
let drawn: { width: number; height: number } | null;

const mockBitmap = (width: number, height: number) =>
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async () => ({ width, height, close: vi.fn() })),
  );

describe('shrinkFlagImage', () => {
  beforeEach(() => {
    drawn = null;
    encoded = { 'image/png': 20 * KB, 'image/webp': 30 * KB };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: (_: unknown, _x: number, _y: number, w: number, h: number) => {
        drawn = { width: w, height: h };
      },
    } as unknown as RenderingContext);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
      (callback, type = 'image/png') => {
        const given = type in encoded ? type : 'image/png';

        callback(new Blob([new Uint8Array(encoded[given])], { type: given }));
      },
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('scales a huge flag down, keeping its proportions', async () => {
    mockBitmap(3940, 2304);
    const result = await shrinkFlagImage(file('ohio.big.png', 'image/png'));

    expect(drawn).toEqual({ width: MAX_FLAG_SIDE, height: 468 });
    expect(result.name).toBe('ohio.big.png');
    expect(result.type).toBe('image/png');
    expect(result.size).toBe(20 * KB);
  });

  it('fits a tall image by its height', async () => {
    mockBitmap(1000, 2000);
    await shrinkFlagImage(file('tall.png', 'image/png'));

    expect(drawn).toEqual({ width: 400, height: MAX_FLAG_SIDE });
  });

  it('leaves small images and SVGs as they are', async () => {
    mockBitmap(MAX_FLAG_SIDE, 500);
    const small = file('small.png', 'image/png');
    const svg = file('flag.svg', 'image/svg+xml');

    expect(await shrinkFlagImage(small)).toBe(small);
    expect(await shrinkFlagImage(svg)).toBe(svg);
    expect(createImageBitmap).toHaveBeenCalledTimes(1);
  });

  it('uses WebP when the PNG is heavy, and for photos', async () => {
    mockBitmap(3000, 2000);
    encoded['image/png'] = 400 * KB;

    const heavy = await shrinkFlagImage(file('crest.png', 'image/png'));
    const photo = await shrinkFlagImage(file('photo.jpg', 'image/jpeg'));

    expect([heavy.name, heavy.type]).toEqual(['crest.webp', 'image/webp']);
    expect([photo.name, photo.type]).toEqual(['photo.webp', 'image/webp']);
  });

  it('keeps photos as JPEG where WebP cannot be encoded (Safari)', async () => {
    mockBitmap(3000, 2000);
    encoded = { 'image/png': 400 * KB, 'image/jpeg': 60 * KB };
    const photo = await shrinkFlagImage(file('photo.jpeg', 'image/jpeg'));

    expect([photo.name, photo.type]).toEqual(['photo.jpg', 'image/jpeg']);
  });

  it('uploads the original when the result is heavier or fails', async () => {
    mockBitmap(3000, 2000);
    encoded = { 'image/png': 600 * KB };
    const original = file('noise.png', 'image/png');

    expect(await shrinkFlagImage(original)).toBe(original);

    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => {
        throw new Error('unreadable');
      }),
    );
    expect(await shrinkFlagImage(original)).toBe(original);
  });
});
