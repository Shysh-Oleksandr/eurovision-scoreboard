import { CONTEST_LOGO_SRC } from '../../model/assetRefs';
import type { DesignElement } from '../../model/design';

import {
  brand,
  finish,
  heart,
  image,
  isRoundTheme,
  pointsScale,
  rect,
  SIZES,
  stack,
  text,
  THEME_BARS,
} from './parts';
import { formatShowDates } from './showDates';
import type { OwnDesign, OwnInput } from './types';

/** Behind a logo in dark ink, as on the scoreboard. */
const LOGO_BACKING = 'rgba(255, 255, 255, 0.94)';

/** The contest's own logo, whole in the heart's place; else the host's heart. */
const markOf = (
  { facts, entry }: OwnInput,
  box: { x: number; y: number; size: number },
): DesignElement[] => {
  const { logo } = facts;
  const { x, y, size } = box;

  if (!logo) {
    return [heart(entry ?? facts.host, x, y, size, facts.whiteHearts)];
  }
  const pad = logo.hasBacking ? size * 0.06 : 0;
  const room = size - pad * 2;
  const w = logo.aspect >= 1 ? room : room * logo.aspect;
  const h = logo.aspect >= 1 ? room / logo.aspect : room;
  const place = { x: x + (size - w) / 2, y: y + (size - h) / 2, w, h };

  return [
    ...(logo.hasBacking
      ? [
          rect(
            'logo-backing',
            {
              x: place.x - pad,
              y: place.y - pad,
              w: w + pad * 2,
              h: h + pad * 2,
            },
            LOGO_BACKING,
            { radius: 32 },
          ),
        ]
      : []),
    image('logo', CONTEST_LOGO_SRC, place, { fit: 'contain' }),
  ];
};

/** The contest's name, where and when it is, and its host. */
export const contest: OwnDesign = {
  id: 'contest',
  kind: 'contest-card',
  shapes: ['portrait', 'wide'],
  backgrounds: ['bright', 'dark', 'picture'],
  // With a logo of its own there's no flag to pick.
  country: (facts) => (facts.logo ? null : facts.host),
  labels: { contest: 'contest', city: 'city', dates: 'dates' },
  build: (input) => {
    const { facts, choices, lang } = input;
    const wide = choices.shape === 'wide';
    const { width, height } = SIZES[choices.shape];
    const margin = wide ? 96 : 72;

    return finish(input, {
      elements: [
        ...pointsScale({
          from: 'bottom',
          box: wide
            ? { x: 0, y: 60, w: width, h: 902 }
            : { x: 0, y: 420, w: width, h: 812 },
          colors: THEME_BARS,
          isRound: isRoundTheme(input),
        }),
        ...markOf(
          input,
          // A square logo fills the corner a heart leaves for the dates.
          facts.logo
            ? wide
              ? { x: 1150, y: 140, size: 680 }
              : { x: 440, y: 610, size: 560 }
            : wide
            ? { x: 1110, y: 130, size: 700 }
            : { x: 390, y: 540, size: 630 },
        ),
        stack(
          'words',
          wide
            ? { x: margin, y: 84, w: 1040, h: 660 }
            : { x: margin, y: 72, w: 936, h: 560 },
          [
            text('contest', facts.contest, wide ? 200 : 180, {
              w: wide ? 1000 : 936,
              lines: wide ? 3 : 2,
              maxHeight: wide ? 420 : 350,
              lineHeight: 1.01,
            }),
            text('city', facts.shows?.city ?? '', wide ? 72 : 66, {
              w: wide ? 800 : 700,
              marginTop: wide ? 34 : 26,
            }),
            text(
              'dates',
              facts.shows ? formatShowDates(facts.shows.dates, lang) : '',
              wide ? 50 : 46,
              {
                w: wide ? 700 : 640,
                lines: 2,
                marginTop: 8,
                lineHeight: 1.15,
                fontWeight: 500,
              },
            ),
          ],
        ),
        brand(margin, height, 47),
      ],
      parts: { flags: ['flag'] },
    });
  },
};
