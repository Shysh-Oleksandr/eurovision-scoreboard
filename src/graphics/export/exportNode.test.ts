import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { isBlankPicture } from './blankPicture';
import { exportNode, NodeGoneError } from './exportNode';
import { holdStill } from './holdStill';

/** What the engine saw on the node each time it looked. */
const seen: string[] = [];
let look: (node: HTMLElement) => Promise<void> = async () => {};

vi.mock('@zumer/snapdom', () => ({
  snapdom: async (node: HTMLElement) => {
    seen.push(node.style.transform);
    await look(node);
    seen.push(node.style.transform);

    return {
      warnings: [],
      toCanvas: async () => ({
        width: 10,
        height: 10,
        toDataURL: () => 'data:image/png;base64,',
      }),
    };
  },
}));
vi.mock('./exportFonts', () => ({ loadExportFonts: async () => [] }));

const wait = (ms = 5) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

let node: HTMLDivElement;

beforeEach(() => {
  seen.length = 0;
  look = async () => {};
  Object.defineProperty(document, 'fonts', {
    value: { ready: Promise.resolve() },
    configurable: true,
  });
  node = document.createElement('div');
  node.style.transform = 'scale(0.5)';
  document.body.append(node);
});
afterEach(() => node.remove());

describe('exportNode', () => {
  it('keeps the zoom off while capturing, and puts the newest one back', async () => {
    look = async (el) => {
      // React, after the window changed size.
      el.style.transform = 'scale(0.4)';
      await wait();
    };
    await exportNode(node, { width: 100, height: 50 });

    expect(seen).toEqual(['none', 'none']);
    expect(node.style.transform).toBe('scale(0.4)');
    expect(node.style.width).toBe('');
  });

  it('runs one export at a time on a node', async () => {
    let open = 0;
    let most = 0;

    look = async () => {
      open += 1;
      most = Math.max(most, open);
      await wait(20);
      open -= 1;
    };
    await Promise.all([
      exportNode(node, { width: 100, height: 50 }),
      wait(8).then(() => exportNode(node, { width: 100, height: 50 })),
    ]);

    expect(most).toBe(1);
    expect(seen).toEqual(['none', 'none', 'none', 'none']);
    expect(node.style.transform).toBe('scale(0.5)');
  });

  it('goes on after one that failed', async () => {
    look = async () => {
      throw new Error('no');
    };
    const first = exportNode(node, {
      width: 100,
      height: 50,
      noFallback: true,
    });

    await expect(first).rejects.toThrow('no');
    look = async () => {};
    await expect(
      exportNode(node, { width: 100, height: 50 }),
    ).resolves.toMatchObject({ width: 10 });
  });

  it('refuses a node that has left the page, also halfway', async () => {
    look = async (el) => el.remove();
    await expect(
      exportNode(node, { width: 100, height: 50 }),
    ).rejects.toBeInstanceOf(NodeGoneError);
    await expect(
      exportNode(node, { width: 100, height: 50 }),
    ).rejects.toBeInstanceOf(NodeGoneError);
  });
});

describe('holdStill', () => {
  it('gives back what was there', () => {
    node.style.width = 'max-content';
    const release = holdStill(node, { width: 100, height: 50 });

    expect(node.style.width).toBe('100px');
    release();
    expect(node.style.width).toBe('max-content');
    expect(node.style.transform).toBe('scale(0.5)');
  });
});

describe('isBlankPicture', () => {
  const picture = (
    width: number,
    height: number,
    colour: (x: number, y: number) => number[],
  ) => {
    const data = new Uint8ClampedArray(width * height * 4);

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        data.set([...colour(x, y), 255], (y * width + x) * 4);
      }
    }

    return isBlankPicture({ data }, width, height);
  };

  it('is one flat colour, with or without the black band', () => {
    expect(picture(40, 40, () => [220, 30, 40])).toBe(true);
    // 160 × 84: the band is 38 wide.
    expect(picture(160, 84, (x) => (x < 38 ? [0, 0, 0] : [220, 30, 40]))).toBe(
      true,
    );
    expect(picture(80, 100, (_, y) => (y < 10 ? [0, 0, 0] : [9, 9, 20]))).toBe(
      true,
    );
    expect(picture(80, 80, (x) => [40 + x / 8, 40, 60])).toBe(true);
  });

  it('isn’t anything with words on it', () => {
    expect(
      picture(160, 84, (x, y) =>
        x > 70 && x < 80 && y > 40 && y < 44 ? [90, 90, 90] : [20, 20, 40],
      ),
    ).toBe(false);
  });
});
