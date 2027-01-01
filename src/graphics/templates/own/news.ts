import {
  BG,
  brand,
  backdrop,
  color,
  finish,
  FLAG_BARS,
  heart,
  isRoundTheme,
  pointsScale,
  SIZES,
  stack,
  text,
} from './parts';
import type { OwnDesign, OwnInput } from './types';

/** Not taking part: bars that are only a shade of the background. */
const QUIET = `color-mix(in srgb, ${color('--flag-1')} 40%, ${BG})`;
const VEIL = `color-mix(in srgb, ${BG} 46%, transparent)`;

const messageOf = ({ words, choices, facts }: OwnInput) =>
  words(`news.${choices.message}`, {
    contest: facts.contest,
    series: facts.series,
    year: facts.year,
  });

/** A country's news: confirmed, back, for the first time, or not this year. */
export const news: OwnDesign = {
  id: 'news',
  kind: 'country-news',
  shapes: ['portrait', 'wide'],
  backgrounds: ['flag', 'theme', 'picture'],
  country: (facts, lastPicked) => lastPicked ?? facts.host,
  labels: { message: 'message' },
  build: (input) => {
    const entry = input.entry ?? input.facts.host;
    const wide = input.choices.shape === 'wide';
    const { width, height } = SIZES[input.choices.shape];
    const isOut = input.choices.message === 'out';
    const margin = wide ? 96 : 72;
    const w = wide ? 930 : 936;
    const scale = pointsScale({
      from: 'right',
      box: wide
        ? { x: 700, y: 0, w: 1220, h: 1080 }
        : // The 1 ends above a one-line name, which reaches the edge.
          { x: 0, y: 0, w: 1080, h: 770 },
      colors: isOut ? [QUIET, QUIET, QUIET] : FLAG_BARS,
      isRound: isRoundTheme(input),
    });
    const { whiteHearts } = input.facts;

    return finish(input, {
      elements: [
        ...scale,
        wide
          ? heart(entry, 1100, 120, 740, whiteHearts)
          : heart(entry, 72, 72, 620, whiteHearts),
        ...(isOut
          ? [backdrop('veil', { x: 0, y: 0, w: width, h: height }, VEIL)]
          : []),
        stack(
          'words',
          wide
            ? { x: margin, y: 96, w, h: 800 }
            : { x: margin, y: 640, w, h: 555 },
          [
            text('name', entry.name, wide ? 300 : 290, {
              w,
              lines: 2,
              maxHeight: wide ? 480 : 316,
              lineHeight: 1.01,
            }),
            text('message', messageOf(input), wide ? 66 : 60, {
              w,
              lines: 2,
              lineHeight: 1.12,
              marginTop: 38,
              fontWeight: 600,
            }),
          ],
          { justify: 'end' },
        ),
        brand(margin, height, margin),
      ],
      parts: { flags: ['flag'], names: ['name'] },
    });
  },
};
