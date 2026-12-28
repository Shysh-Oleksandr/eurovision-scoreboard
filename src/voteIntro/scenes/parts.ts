import type { Area, Circle, IntroStage } from './types';

/*
 * What the looks share: the name, fitted, the rest of a card's words, and a
 * circular hole that follows a ring across the board.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

export const svgEl = <K extends keyof SVGElementTagNameMap>(
  name: K,
  attributes: Record<string, string | number> = {},
): SVGElementTagNameMap[K] => {
  const el = document.createElementNS(SVG_NS, name);

  Object.entries(attributes).forEach(([key, value]) =>
    el.setAttribute(key, String(value)),
  );

  return el;
};

/** Every way to put the words on two lines, the one-line name first. */
export const nameLines = (name: string): string[][] => {
  const words = name.trim().split(/\s+/);

  return [
    [words.join(' ')],
    ...words
      .slice(1)
      .map((_, i) => [
        words.slice(0, i + 1).join(' '),
        words.slice(i + 1).join(' '),
      ]),
  ];
};

/** Two lines have to be worth it: this much bigger than one. */
const TWO_LINES_FROM = 1.15;
const PROBE_PX = 100;

/**
 * The biggest size at which the name fits `room` px, up to `max`: on one
 * line, or on two when that makes it clearly bigger. `measure` gives the
 * width of the lines at `PROBE_PX`.
 */
export const fitName = (
  name: string,
  room: number,
  max: number,
  measure: (lines: string[]) => number,
): { lines: string[]; size: number } => {
  const fits = nameLines(name).map((lines) => ({
    lines,
    size: Math.min(max, (PROBE_PX * room) / Math.max(measure(lines), 1)),
  }));

  return fits.reduce((best, fit) =>
    fit.size > best.size * TWO_LINES_FROM ? fit : best,
  );
};

/** The voter's name, centred on `area` and sized to fit it. */
export const createName = (
  { layer, voter, uppercase, phone }: IntroStage,
  area: Area,
  max: number,
  room = area.width * (phone ? 0.88 : 0.74),
): HTMLElement => {
  const el = document.createElement('div');
  const setLines = (lines: string[]) =>
    el.replaceChildren(
      ...lines.flatMap((line, i) =>
        i === 0 ? [line] : [document.createElement('br'), line],
      ),
    );

  el.className = `dp-vote-intro-name ${uppercase ? 'uppercase' : ''}`;
  el.setAttribute('translate', 'no');
  el.style.left = `${area.left + area.width / 2}px`;
  el.style.fontSize = `${PROBE_PX}px`;
  layer.append(el);

  const { lines, size } = fitName(voter.name, room, max, (candidate) => {
    setLines(candidate);

    return el.offsetWidth;
  });

  setLines(lines);
  el.style.fontSize = `${size}px`;

  return el;
};

/** A phone on its side: every row of words counts. */
export const isShort = ({ phone, area }: IntroStage) =>
  !phone && area.height < 420;

/** Moved and scaled by hand, so it's as large as this says. */
export interface Badge {
  el: HTMLElement;
  width: number;
  height: number;
  /** Puts its top left corner there. */
  place: (left: number, top: number) => void;
}

/** The running order number, in the badge it has on the board. */
export const createNumber = (
  { layer, card }: IntroStage,
  scale: number,
): Badge | null => {
  if (!card?.number) return null;

  const el = document.createElement('div');

  el.className = 'dp-vote-intro-number';
  el.append(card.number);
  layer.append(el);
  el.style.transform = `scale(${scale})`;

  return {
    el,
    width: el.offsetWidth * scale,
    height: el.offsetHeight * scale,
    place: (left, top) => {
      el.style.left = `${left}px`;
      el.style.top = `${top}px`;
    },
  };
};

/** Round a part, for its shadow and its way in. */
const PART_ROOM = 24;

/**
 * Puts a part of the words, `place` px in the layer, in a box of its own that
 * stands still: what a ring's mask goes on.
 */
export const createPart = (
  { layer }: IntroStage,
  el: HTMLElement,
  { left, top, width, height }: Area,
): HTMLElement => {
  const box = document.createElement('div');

  Object.assign(box.style, {
    position: 'absolute',
    left: `${left - PART_ROOM}px`,
    top: `${top - PART_ROOM}px`,
    width: `${width + PART_ROOM * 2}px`,
    height: `${height + PART_ROOM * 2}px`,
  });
  el.style.left = `${PART_ROOM}px`;
  el.style.top = `${PART_ROOM}px`;
  box.append(el);
  layer.append(box);

  return box;
};

/** The artist and the song shrink this much before they wrap. */
const TEXT_SHRINK = 0.8;

/**
 * The artist and the song under the name: on one line where they fit, else
 * (and always on phones) one below the other. Never cut. Placed by its top,
 * centred on `x`.
 */
export const createSong = (
  { layer, card, phone }: IntroStage,
  room: number,
  max: number,
): { el: HTMLElement; place: (x: number, top: number) => void } | null => {
  const { artist, song } = card ?? {};

  if (!artist && !song) return null;

  const el = document.createElement('div');
  const setLines = (stacked: boolean) => {
    el.classList.toggle('is-stacked', stacked);
    el.replaceChildren();
    if (artist) {
      const strong = document.createElement('b');

      strong.textContent = artist;
      el.append(strong);
    }
    if (artist && song && !stacked) el.append(' – ');
    if (song) {
      const title = document.createElement('span');

      title.textContent = song;
      el.append(title);
    }
  };
  /** The size at which it's as wide as the room, unwrapped. */
  const fit = (stacked: boolean) => {
    setLines(stacked);

    return (PROBE_PX * room) / Math.max(el.offsetWidth, 1);
  };

  el.className = 'dp-vote-intro-song';
  el.setAttribute('translate', 'no');
  el.style.fontSize = `${PROBE_PX}px`;
  el.style.whiteSpace = 'nowrap';
  layer.append(el);

  const least = max * TEXT_SHRINK;
  let size = phone ? 0 : fit(false);

  if (size < least) size = fit(true);
  // Only when it doesn't fit: shrunk to exactly the room, a rounded pixel
  // broke the line in the middle of a title.
  if (size < least) {
    el.style.whiteSpace = '';
    el.style.maxWidth = `${room}px`;
  }
  el.style.fontSize = `${Math.min(max, Math.max(size, least))}px`;

  return {
    el,
    place: (x, top) => {
      el.style.left = `${x}px`;
      el.style.top = `${top}px`;
    },
  };
};

/**
 * Shows only the part of an element inside the circle, or outside of it. The
 * circle is in the layer's px; the element may have a zoom of its own.
 */
export const createCircleMask = (layer: HTMLElement) => {
  const origin = layer.getBoundingClientRect();
  const places = new Map<HTMLElement, { x: number; y: number; k: number }>();
  const opened = new Set<HTMLElement>();

  const placeOf = (el: HTMLElement) => {
    const known = places.get(el);

    if (known) return known;

    const rect = Element.prototype.getBoundingClientRect.call(el);
    const place = {
      x: rect.left - origin.left,
      y: rect.top - origin.top,
      k: rect.width / el.offsetWidth || 1,
    };

    places.set(el, place);

    return place;
  };

  return {
    show: (
      el: HTMLElement,
      { x, y, r }: Circle,
      side: 'inside' | 'outside',
    ) => {
      const place = placeOf(el);

      opened.delete(el);

      const at = `${(x - place.x) / place.k}px ${(y - place.y) / place.k}px`;
      const edge = Math.max(0, r / place.k);
      const [inner, outer] =
        side === 'inside' ? ['#000', 'transparent'] : ['transparent', '#000'];
      const image = `radial-gradient(circle at ${at}, ${inner} ${edge}px, ${outer} ${
        edge + 0.7
      }px)`;

      el.style.setProperty('-webkit-mask-image', image);
      el.style.setProperty('mask-image', image);
    },
    /**
     * All of it, with the mask still there. Taking a mask off makes the
     * browser build its layers anew, and for a frame or two parts of the name
     * and the rings were missing. So a mask stays until the scene is cleared.
     */
    open: (el: HTMLElement) => {
      if (opened.has(el)) return;

      const image = 'radial-gradient(circle, #000 0, #000 100%)';

      opened.add(el);
      el.style.setProperty('-webkit-mask-image', image);
      el.style.setProperty('mask-image', image);
    },
    /** All of it again. */
    release: (el: HTMLElement) => {
      el.style.removeProperty('-webkit-mask-image');
      el.style.removeProperty('mask-image');
    },
    releaseAll: () => {
      places.forEach((_, el) => {
        el.style.removeProperty('-webkit-mask-image');
        el.style.removeProperty('mask-image');
      });
    },
  };
};

/** A card taken over fades out over this, when no ring wipes it. */
const GONE_S = 0.16;

export const fadeAt = (at: number) => Math.max(0, 1 - at / GONE_S);

/** Fades the board by hand, without its own transition. */
export const createBoardFade = (board: HTMLElement | null) => ({
  set: (opacity: number) => {
    if (!board) return;
    board.style.transition = 'none';
    board.style.opacity = String(opacity);
  },
  clear: () => {
    if (!board) return;
    // In this order: put back from where it is, with its own transition.
    board.style.transition = '';
    board.style.opacity = '';
  },
});
