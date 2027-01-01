import { EMPTY_PHOTO } from '../../model/assetRefs';

import {
  ACCENT,
  brand,
  fade,
  finish,
  FLAG_BARS,
  heart,
  image,
  isRoundTheme,
  pointsScale,
  SIZES,
  stack,
  text,
} from './parts';
import type { OwnDesign } from './types';

const PHOTO = { x: 0, y: 0, w: SIZES.wide.width, h: 820 };
const STRIP = { y: 832, h: 236 };
const MARGIN = 96;

/** An entry as a television recap shows it while the lines are open. */
export const recap: OwnDesign = {
  id: 'recap',
  kind: 'voting-recap',
  shapes: ['wide'],
  backgrounds: ['flag', 'theme', 'picture'],
  country: (facts, lastPicked) => lastPicked ?? facts.host,
  labels: { vote: 'vote', address: 'address' },
  photos: () => ['photo'],
  build: (input) => {
    const { facts, photos, words } = input;
    const entry = input.entry ?? facts.host;
    const scale = (x: number, prefix: string) =>
      pointsScale({
        from: 'right',
        box: { ...PHOTO, x, w: PHOTO.w - x },
        colors: FLAG_BARS,
        isRound: isRoundTheme(input),
      }).map((bar) => ({ ...bar, id: `${prefix}-${bar.id}` }));

    return finish(input, {
      elements: [
        // The long bars are what an empty place shows. The short ones lie on
        // them unseen, and on the photo once there is one.
        ...scale(440, 'under'),
        image('photo', photos.photo ?? EMPTY_PHOTO, PHOTO),
        // White words on any photo.
        ...(photos.photo
          ? [
              fade(
                'photo-top',
                { x: 0, y: 0, w: PHOTO.w, h: 190 },
                'linear-gradient(180deg, rgba(0, 0, 0, 0.55), rgba(0, 0, 0, 0))',
              ),
            ]
          : []),
        ...scale(1560, 'over'),
        stack(
          'who',
          { x: MARGIN, ...STRIP, w: 1290 },
          [
            text(
              'number',
              entry.number === undefined
                ? ''
                : String(entry.number).padStart(2, '0'),
              176,
              { w: 236, lineHeight: 1 },
            ),
            heart(entry, 0, 0, 180, facts.whiteHearts),
            stack(
              'words',
              { w: 800, h: 220 },
              [
                text('name', entry.name, 92, { w: 800 }),
                text(
                  'song',
                  [entry.artist, entry.song].filter(Boolean).join(' – '),
                  44,
                  {
                    w: 800,
                    lines: 2,
                    maxHeight: 98,
                    lineHeight: 1.1,
                    marginTop: 8,
                    fontWeight: 500,
                  },
                ),
              ],
              { justify: 'center' },
            ),
          ],
          { direction: 'row', align: 'center', gap: 26 },
        ),
        stack(
          'call',
          { x: 1400, ...STRIP, w: 424 },
          [
            text('vote', words('recap.vote'), 76, {
              w: 424,
              align: 'right',
              color: ACCENT,
            }),
            text('address', '', 40, {
              w: 424,
              align: 'right',
              marginTop: 10,
              fontWeight: 600,
            }),
          ],
          { justify: 'center' },
        ),
        { ...brand(MARGIN, PHOTO.h, 737), shadow: true },
      ],
      parts: {
        flags: ['flag'],
        names: ['name'],
        number: 'number',
        pair: 'song',
      },
    });
  },
};
