import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { VOTE_INTRO_LOOKS, VoteIntroLook } from '../looks';
import { LOOK_TIMES } from '../timings';

import type { CardText, IntroScene } from './types';

import { SCENES } from '.';

import { CARD_IN_S } from '@/flagParade/timings';

interface Ring {
  x: number;
  y: number;
  r: number;
  width: number;
}

/**
 * A canvas that remembers the rings stroked since it was last cleared, where
 * they are in the layer.
 */
const createFakeContext = () => {
  let at = { x: 0, y: 0, k: 1 };
  let arc = { x: 0, y: 0, r: 0 };
  const saved: (typeof at)[] = [];
  const rings: Ring[] = [];
  const known: Record<string, unknown> = {
    rings,
    clearRect: () => rings.splice(0),
    save: () => saved.push(at),
    restore: () => {
      at = saved.pop() ?? at;
    },
    translate: (x: number, y: number) => {
      at = { ...at, x: at.x + x * at.k, y: at.y + y * at.k };
    },
    scale: (k: number) => {
      at = { ...at, k: at.k * k };
    },
    arc: (x: number, y: number, r: number) => {
      arc = { x, y, r };
    },
    stroke: () =>
      rings.push({
        x: at.x + arc.x * at.k,
        y: at.y + arc.y * at.k,
        r: arc.r * at.k,
        width: (known.lineWidth as number) * at.k,
      }),
    measureText: () => ({}),
  };

  return new Proxy(known, {
    get: (target, key: string) => (key in target ? target[key] : () => {}),
  });
};

beforeAll(() => {
  const contexts = new WeakMap<HTMLCanvasElement, unknown>();

  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    function getContext(this: HTMLCanvasElement) {
      if (!contexts.has(this)) contexts.set(this, createFakeContext());

      return contexts.get(this) as CanvasRenderingContext2D;
    } as never,
  );
});

const ringsOf = (layer: HTMLElement) =>
  (
    layer.querySelector('canvas')!.getContext('2d') as unknown as {
      rings: Ring[];
    }
  ).rings;

/*
 * Whatever moment a look is taken away at (Pause, Undo, a resize), it leaves
 * the board as it found it.
 */

const build = (look: VoteIntroLook, withBoard = true) => {
  const layer = document.createElement('div');
  const board = document.createElement('div');
  const rows = document.createElement('div');

  rows.className = 'container-wrapping-flipper';
  board.append(rows);
  document.body.append(layer, board);

  const scene = SCENES[look]({
    layer,
    width: 1440,
    height: 900,
    area: { left: 58, top: 88, width: 958, height: 640 },
    phone: false,
    voter: { code: 'BA', name: 'Bosnia & Herzegovina', flag: undefined },
    uppercase: true,
    colors: ['#002395', '#fecb00'],
    board: withBoard ? board : null,
    getNext: () => (withBoard ? rows : null),
  });

  return { layer, board, rows, scene };
};

afterEach(() => document.body.replaceChildren());

describe.each([...VOTE_INTRO_LOOKS])('%s', (look) => {
  const { exitMs, totalMs } = LOOK_TIMES[look];

  it('lasts as long as the show thinks', () => {
    const { scene } = build(look);

    expect(scene.timeline.duration() * 1000).toBeCloseTo(totalMs, -1);
    expect(exitMs).toBeLessThan(totalMs);
  });

  it.each([0, 0.1, 0.4, 1, exitMs / 1000, 1.8, totalMs / 1000])(
    'leaves nothing on the board when it goes at %s s',
    (at) => {
      const { layer, board, rows, scene } = build(look);

      scene.timeline.time(at);
      scene.clear();

      expect(layer.childElementCount).toBe(0);
      expect(board.getAttribute('style') || '').toBe('');
      expect(rows.getAttribute('style') || '').toBe('');
    },
  );

  it('plays without a board, for the preview', () => {
    const { layer, scene } = build(look, false);

    scene.timeline.time(1.2);
    expect(layer.textContent).toContain('Herzegovina');
    scene.timeline.time(totalMs / 1000);
    scene.clear();
  });
});

/* Firefox, once it couldn't give a canvas its memory (ticket 18). */
describe.each([...VOTE_INTRO_LOOKS])('%s, with a failed canvas', (look) => {
  const { totalMs } = LOOK_TIMES[look];

  it('still shows the name, and leaves the board as it was', () => {
    const fail = () => {
      throw new DOMException('Canvas is already in error state.');
    };
    // The fake one of `beforeAll`, put back below.
    const getContext = vi.mocked(HTMLCanvasElement.prototype.getContext);
    const working = getContext.getMockImplementation()!;

    getContext.mockImplementation((() => ({
      setTransform: fail,
      clearRect: fail,
      drawImage: fail,
    })) as never);

    try {
      const { layer, board, rows, scene } = build(look);
      const name = layer.querySelector<HTMLElement>('.dp-vote-intro-name')!;

      scene.timeline.time(1);
      expect(name.style.visibility).not.toBe('hidden');
      scene.timeline.time(totalMs / 1000);
      scene.clear();
      expect(
        (board.getAttribute('style') || '') +
          (rows.getAttribute('style') || ''),
      ).toBe('');
    } finally {
      getContext.mockImplementation(working);
    }
  });
});

/*
 * The flag parade's cards (docs/flag-parade.md §4–5): more words, and one
 * card over the last.
 */
describe.each([...VOTE_INTRO_LOOKS])('%s, as a card', (look) => {
  const { exitMs, totalMs } = LOOK_TIMES[look];
  const out = (exitMs + 300) / 1000;

  const setup = () => {
    const host = document.createElement('div');
    const board = document.createElement('div');
    const rows = document.createElement('div');

    rows.className = 'container-wrapping-flipper';
    board.append(rows);
    document.body.append(host, board);

    const add = (
      name: string,
      card: CardText,
      previous: IntroScene | null = null,
    ) => {
      const layer = document.createElement('div');

      host.append(layer);

      const scene = SCENES[look]({
        layer,
        width: 1440,
        height: 900,
        area: { left: 58, top: 88, width: 958, height: 640 },
        phone: false,
        voter: { code: 'SE', name, flag: undefined },
        uppercase: true,
        colors: ['#006aa7', '#fecc02'],
        board,
        getNext: () => rows,
        card,
        previous,
        mirrored: !!previous,
      });

      return { layer, scene };
    };

    return { board, rows, add };
  };
  const badge = (number: string) => {
    const el = document.createElement('div');

    el.textContent = number;

    return el;
  };
  const style = (el: HTMLElement) => el.getAttribute('style') || '';

  it('has the number, the artist and the song, or only what there is', () => {
    const { add } = setup();
    const all = add('Sweden', {
      number: badge('09'),
      artist: 'Loreen',
      song: 'Tattoo',
    });

    expect(all.layer.textContent).toContain('09');
    expect(all.layer.textContent).toContain('Loreen – Tattoo');

    const song = add('Loreen', { number: null, song: 'Tattoo' });

    expect(song.layer.textContent).toContain('Tattoo');
    expect(song.layer.textContent).not.toContain('–');
    expect(
      add('Sweden', { number: null }).layer.querySelector(
        '.dp-vote-intro-song',
      ),
    ).toBeNull();
  });

  it('wipes the last card away and leaves the board out of it', () => {
    const { board, rows, add } = setup();
    const first = add('Sweden', { number: badge('01') });

    first.scene.timeline.time(1);
    expect(board.style.opacity).toBe('0');

    const second = add('Norway', { number: badge('02') }, first.scene);

    second.scene.timeline.time(0.3);
    expect(style(first.layer) + first.layer.innerHTML).toMatch(
      /mask-image|opacity: 0/,
    );
    expect(board.style.opacity).toBe('0');
    first.scene.clear();
    // The first card's mask on it went with that card.
    expect(style(rows)).toBe('');
    second.scene.timeline.time(1);
    expect(first.layer.childElementCount).toBe(0);
    expect(board.style.opacity).toBe('0');

    // The last one uncovers the board.
    second.scene.timeline.time(out);
    expect(Number(board.style.opacity)).toBeGreaterThan(0);
    second.scene.timeline.time(totalMs / 1000);
    second.scene.clear();
    expect(style(board) + style(rows)).toBe('');
  });

  it('has nothing large drawn anew by the page while it plays', () => {
    // Tiles that weren't ready cut bands and letters off (`canvas.ts`): what
    // moves is on the canvas, and a mask only goes on the small parts.
    const { add } = setup();
    const { layer, scene } = add('Sweden', {
      number: badge('01'),
      song: 'Tattoo',
    });

    [0.2, 0.61, 0.63, 0.9, 1.4, out].forEach((at) => {
      scene.timeline.time(at);
      expect(layer.querySelectorAll('canvas')).toHaveLength(1);
      expect(style(layer)).not.toContain('mask');
      layer
        .querySelectorAll('[style*="mask-image"]')
        .forEach((el) =>
          expect(
            el.querySelector('.dp-vote-intro-number, .dp-vote-intro-song'),
          ).not.toBeNull(),
        );
    });
  });

  it.each([0, 0.2, 0.5, 1, out])(
    'leaves nothing behind when both go at %s s',
    (at) => {
      const { board, rows, add } = setup();
      const first = add('Sweden', { number: badge('01'), song: 'Tattoo' });

      first.scene.timeline.time(1);

      const second = add('Norway', { number: null }, first.scene);

      second.scene.timeline.time(at);
      first.scene.clear();
      second.scene.clear();
      expect(style(board) + style(rows)).toBe('');
      expect(first.layer.childElementCount).toBe(0);
      expect(second.layer.childElementCount).toBe(0);
    },
  );
});

/*
 * The new ring rests short of the corners: whatever is left of the last
 * card's rings there would vanish in one frame when that card goes.
 */
describe('the last card’s bands', () => {
  it.each([
    ['a desktop', 1440, 900, { left: 58, top: 88, width: 958, height: 640 }],
    [
      'a big screen',
      2560,
      1440,
      { left: 102, top: 130, width: 1700, height: 1000 },
    ],
    ['a phone', 390, 844, { left: 0, top: 64, width: 390, height: 620 }],
    [
      'a phone on its side',
      844,
      390,
      { left: 14, top: 52, width: 487, height: 320 },
    ],
  ])('are off the screen before it goes: %s', (_, width, height, area) => {
    const host = document.createElement('div');

    document.body.append(host);

    const add = (previous: IntroScene | null, mirrored: boolean) => {
      const layer = document.createElement('div');

      host.append(layer);

      const scene = SCENES.bands({
        layer,
        width,
        height,
        area,
        phone: width < 600,
        voter: { code: 'SE', name: 'Sweden', flag: undefined },
        uppercase: true,
        colors: ['#006aa7', '#fecc02'],
        board: null,
        getNext: () => null,
        card: { number: null },
        previous,
        mirrored,
      });

      return { layer, scene };
    };

    [false, true].forEach((mirrored) => {
      const first = add(null, mirrored);

      first.scene.timeline.time(LOOK_TIMES.bands.exitMs / 1000 - 0.001);
      add(first.scene, !mirrored).scene.timeline.time(CARD_IN_S);

      const rings = ringsOf(first.layer);

      expect(rings).toHaveLength(6);
      rings.forEach(({ x, y, r, width: band }) => {
        const farthest = Math.max(
          ...[0, width].flatMap((cx) =>
            [0, height].map((cy) => Math.hypot(cx - x, cy - y)),
          ),
        );

        expect(
          r - band / 2 >= farthest - 2 || y - r - band / 2 >= height - 2,
        ).toBe(true);
      });
    });
  });
});
