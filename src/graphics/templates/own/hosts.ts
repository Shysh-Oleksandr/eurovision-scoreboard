import { EMPTY_PHOTO, isEmptyPhoto } from '../../model/assetRefs';
import type { DesignElement } from '../../model/design';

import {
  backdrop,
  BG,
  brand,
  color,
  fade,
  finish,
  FLAG_BARS,
  heart,
  image,
  isRoundTheme,
  SIZES,
  stack,
  text,
} from './parts';
import type { OwnDesign, OwnInput } from './types';

export const MAX_HOSTS = 4;

/** Each column is this much of the tallest lower than the next one. */
const STEP = 0.1;
const INKS = [
  color('--flag-ink-1'),
  color('--flag-ink-2'),
  color('--flag-ink-3'),
] as const;

interface Row {
  x: number;
  /** All columns with what's between them. */
  w: number;
  gap: number;
  /** What they stand on, and how tall the last one is. */
  floor: number;
  h: number;
  name: number;
}

/** A letter of the interface font, as a share of its size. */
const LETTER = 0.62;

/**
 * One size for all names, by their longest word; only one much longer than
 * the others gets smaller than them.
 */
const sizeForAll = (
  { typed }: OwnInput,
  hosts: number,
  w: number,
  most: number,
) => {
  const letters = Array.from({ length: hosts }, (_, i) =>
    (typed[`name-${i + 1}`] ?? '').split(/[\s-]+/).map((word) => word.length),
  ).flat();
  const fitting = w / (Math.max(1, ...letters) * LETTER);

  return Math.round(Math.min(most, Math.max(most * 0.55, fitting)));
};

/** Hosts from left to right, each a step higher, as the scale's bars are. */
const columns = (input: OwnInput, row: Row): DesignElement[] => {
  const { hosts } = input.choices;
  const w = (row.w - row.gap * (hosts - 1)) / hosts;
  const radius = isRoundTheme(input) ? Math.min(w / 2.6, 150) : 8;

  const nameSize = sizeForAll(input, hosts, w - 50, row.name);

  return Array.from({ length: hosts }, (_, i) => {
    const n = i + 1;
    const fromLast = hosts - n;
    const h = row.h * (1 - STEP * fromLast);
    const src = input.photos[`photo-${n}`];
    const hasPhoto = !isEmptyPhoto(src);
    // The foot goes under the floor: only the top is round.
    const box = {
      x: row.x + i * (w + row.gap),
      y: row.floor - h,
      w,
      h: h + radius,
    };

    return [
      backdrop(
        `column-${n}`,
        // Its edge would shine through the photo's.
        hasPhoto ? { ...box, x: box.x + 2, y: box.y + 2, w: w - 4 } : box,
        FLAG_BARS[fromLast % 3],
        { radius },
      ),
      image(`photo-${n}`, src ?? EMPTY_PHOTO, box, { radius }),
      ...(hasPhoto
        ? [
            fade(
              `fade-${n}`,
              { x: box.x, y: row.floor - 300, w, h: 302 },
              `linear-gradient(180deg, color-mix(in srgb, ${BG} 0%, transparent), ${BG} 96%)`,
            ),
          ]
        : []),
      stack(
        `foot-${n}`,
        {
          x: box.x + 28,
          y: row.floor - 210,
          w: w - 50,
          h: hasPhoto ? 200 : 182,
        },
        [
          // Typed by the fan: nobody knows who hosts a contest.
          text(`name-${n}`, '', nameSize, {
            w: w - 50,
            lines: 2,
            maxHeight: nameSize * 2,
            lineHeight: 1,
            color: hasPhoto ? '#ffffff' : INKS[fromLast % 3],
          }),
        ],
        { justify: 'end' },
      ),
    ];
  }).flat();
};

/** Who presents the contest: a column with a photo for each. */
export const hosts: OwnDesign = {
  id: 'hosts',
  kind: 'people',
  shapes: ['wide', 'portrait'],
  backgrounds: ['flag', 'theme', 'picture'],
  country: (facts) => facts.host,
  labels: {
    heading: 'heading',
    contest: 'contest',
    'name-1': 'host',
    'name-2': 'host',
    'name-3': 'host',
    'name-4': 'host',
  },
  photos: (choices) =>
    Array.from({ length: choices.hosts }, (_, i) => `photo-${i + 1}`),
  build: (input) => {
    const { facts, words, choices } = input;
    const entry = input.entry ?? facts.host;
    const wide = choices.shape === 'wide';
    const { width, height } = SIZES[choices.shape];
    const margin = wide ? 96 : 72;
    const floor = wide ? 980 : 1230;

    return finish(input, {
      elements: [
        ...columns(
          input,
          wide
            ? { x: 680, w: 1144, gap: 16, floor, h: 900, name: 76 }
            : { x: margin, w: 936, gap: 14, floor, h: 890, name: 60 },
        ),
        // Past the edge, or a sliver of the columns shows there when it's scaled.
        backdrop(
          'floor',
          { x: 0, y: floor, w: width, h: height - floor + 60 },
          BG,
        ),
        wide
          ? heart(entry, 80, 84, 300, facts.whiteHearts)
          : heart(entry, 800, 50, 220, facts.whiteHearts),
        stack(
          'words',
          wide
            ? { x: margin, y: 420, w: 540, h: 500 }
            : { x: margin, y: margin, w: 700, h: 260 },
          [
            text('heading', words('hosts.title'), wide ? 150 : 130, {
              w: wide ? 540 : 690,
              lines: wide ? 2 : 1,
              lineHeight: 0.98,
            }),
            text('contest', facts.contest, wide ? 48 : 46, {
              w: wide ? 520 : 660,
              lines: 2,
              lineHeight: 1.15,
              marginTop: wide ? 20 : 14,
              fontWeight: 500,
            }),
          ],
          wide ? { justify: 'end' } : {},
        ),
        brand(margin, height, wide ? 32 : 42),
      ],
      parts: { flags: ['flag'] },
    });
  },
};
