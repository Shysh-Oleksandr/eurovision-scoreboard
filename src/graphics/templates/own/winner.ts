import type { DesignElement } from '../../model/design';
import type { FillEntry } from '../countryParts';

import {
  ACCENT,
  BG,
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
  THEME_BARS,
} from './parts';
import type { OwnDesign, OwnFacts, OwnInput } from './types';
import { leadText, placeText } from './words';

/** The final's, once it's over. */
const winnerOf = (facts: OwnFacts): FillEntry | null =>
  facts.groups.flatMap((g) => g.entries).find((e) => e.final?.place === 1) ??
  null;

const CLEAR = `color-mix(in srgb, ${BG} 0%, transparent)`;

/** What it says, in every layout under the same ids. */
const wordsOf = ({ entry, words, typed }: OwnInput) => {
  const result = entry?.final;
  // Points typed by hand aren't the ones the lead was worked out from.
  const points = typed.points ?? String(result?.points ?? '');
  const isTheirs = points === String(result?.points ?? '');

  return {
    heading: placeText(words, result),
    name: entry?.name ?? '',
    who: [entry?.artist, entry?.song].filter(Boolean).join(' – '),
    points,
    lead: isTheirs
      ? leadText(words, result)
      : points.trim()
      ? leadText(words, { points: Number(points) || 0 })
      : '',
  };
};

/** As wide as its digits, so what follows stands beside them. */
const widthOf = (points: string, size: number) =>
  Math.round(Math.max(2, points.length) * size * 0.7);

interface Sizes {
  w: number;
  heading: number;
  name: { size: number; maxHeight: number; marginTop: number };
  who: {
    size: number;
    lines: number;
    maxHeight?: number;
    marginTop: number;
    w: number;
  };
}

const upperTexts = (
  said: ReturnType<typeof wordsOf>,
  { w, heading, name, who }: Sizes,
) => [
  text('heading', said.heading, heading, { w, color: ACCENT }),
  text('name', said.name, name.size, {
    w,
    lines: 2,
    maxHeight: name.maxHeight,
    lineHeight: 1.01,
    marginTop: name.marginTop,
  }),
  text('who', said.who, who.size, {
    w: who.w,
    lines: who.lines,
    maxHeight: who.maxHeight,
    lineHeight: 1.15,
    marginTop: who.marginTop,
    fontWeight: 500,
  }),
];

/** Who won, or how another country did; before the result, a question. */
export const winner: OwnDesign = {
  id: 'winner',
  kind: 'winner',
  shapes: ['portrait', 'wide'],
  backgrounds: ['flag', 'theme', 'picture'],
  country: winnerOf,
  canBeEmpty: true,
  labels: { heading: 'heading', contest: 'contest' },
  photos: () => ['photo'],
  build: (given) => {
    const isOpen = !given.entry;
    // Nobody's colours yet.
    const input: OwnInput =
      isOpen && given.choices.background === 'flag'
        ? { ...given, choices: { ...given.choices, background: 'theme' } }
        : given;
    const { entry, facts, photos, words, choices } = input;
    const wide = choices.shape === 'wide';
    const { width, height } = SIZES[choices.shape];
    const margin = wide ? 96 : 72;
    const colors = isOpen ? THEME_BARS : FLAG_BARS;
    const isRound = isRoundTheme(input);
    const said = wordsOf(input);
    const mark = (x: number, y: number, size: number) =>
      entry ? [heart(entry, x, y, size, facts.whiteHearts)] : [];
    const contest = (x: number, y: number, w: number, isRight = true) =>
      text('contest', facts.contest, 32, {
        x,
        y,
        w,
        fontWeight: 600,
        lineHeight: 1.2,
        ...(isRight ? { align: 'right' as const } : {}),
      });
    const question = (w: number, size: number) =>
      text('heading', words('winner.open'), size, {
        w,
        lines: 3,
        maxHeight: size * 2,
        lineHeight: 0.98,
      });

    const withPhoto = (src: string): DesignElement[] =>
      wide
        ? [
            image('photo', src, { x: 800, y: 0, w: 1120, h: 1080 }),
            fade(
              'photo-fade',
              { x: 790, y: 0, w: 420, h: 1080 },
              `linear-gradient(90deg, ${BG} 3%, ${CLEAR} 100%)`,
            ),
            ...pointsScale({
              from: 'right',
              box: { x: 1560, y: 0, w: 360, h: 1080 },
              colors,
              isRound,
            }),
            ...mark(88, 78, 230),
            stack(
              'words',
              { x: margin, y: 330, w: 860, h: 572 },
              isOpen
                ? [question(700, 170)]
                : [
                    ...upperTexts(said, {
                      w: 860,
                      heading: 58,
                      name: { size: 200, maxHeight: 270, marginTop: 10 },
                      who: { size: 46, lines: 2, marginTop: 14, w: 760 },
                    }),
                    stack(
                      'result',
                      { w: 860, h: 150 },
                      [
                        text('points', said.points, 150, {
                          w: widthOf(said.points, 150),
                          lineHeight: 1,
                        }),
                        text('lead', said.lead, 42, {
                          w: 420,
                          lines: 2,
                          lineHeight: 1.12,
                          fontWeight: 600,
                        }),
                      ],
                      { direction: 'row', align: 'center', gap: 24 },
                    ),
                  ],
              { justify: 'end' },
            ),
            brand(margin, height, margin),
            contest(480, height - margin - 36, 460, false),
          ]
        : [
            image('photo', src, { x: 0, y: 0, w: width, h: 760 }),
            fade(
              'photo-fade',
              { x: 0, y: 520, w: width, h: 242 },
              `linear-gradient(180deg, ${CLEAR}, ${BG})`,
            ),
            ...pointsScale({
              from: 'right',
              box: { x: 720, y: 0, w: 360, h: 700 },
              colors,
              isRound,
            }),
            ...mark(62, 500, 260),
            stack(
              'words',
              { x: margin, y: 772, w: 936, h: 462 },
              isOpen
                ? [question(936, 170)]
                : [
                    ...upperTexts(said, {
                      w: 936,
                      heading: 50,
                      name: { size: 180, maxHeight: 190, marginTop: 4 },
                      who: {
                        size: 40,
                        lines: 2,
                        maxHeight: 78,
                        marginTop: 8,
                        w: 936,
                      },
                    }),
                    stack(
                      'result',
                      { w: 936, h: 130 },
                      [
                        text('points', said.points, 130, {
                          w: widthOf(said.points, 130),
                          lineHeight: 1,
                        }),
                        text('lead', said.lead, 38, {
                          w: 560,
                          lines: 2,
                          lineHeight: 1.12,
                          fontWeight: 600,
                        }),
                      ],
                      { direction: 'row', align: 'center', gap: 20 },
                    ),
                  ],
            ),
            brand(margin, height, margin - 8),
            contest(460, height - margin - 28, 548),
          ];

    const withoutPhoto = (): DesignElement[] => [
      ...pointsScale({
        from: 'bottom',
        box: wide
          ? {
              x: isOpen ? 0 : 860,
              y: 130,
              w: isOpen ? width : 1060,
              h: 832,
            }
          : { x: 0, y: 490, w: width, h: 742 },
        colors,
        isRound,
      }),
      ...(wide ? mark(1190, 90, 680) : mark(455, 492, 590)),
      stack(
        'words',
        wide
          ? { x: margin, y: 84, w: 1000, h: 560 }
          : { x: margin, y: 64, w: 936, h: 430 },
        isOpen
          ? [question(wide ? 1000 : 936, wide ? 190 : 180)]
          : upperTexts(
              said,
              wide
                ? {
                    w: 1000,
                    heading: 64,
                    name: { size: 250, maxHeight: 390, marginTop: 14 },
                    who: { size: 48, lines: 2, marginTop: 30, w: 900 },
                  }
                : {
                    w: 936,
                    heading: 54,
                    name: { size: 230, maxHeight: 244, marginTop: 4 },
                    who: { size: 40, lines: 2, marginTop: 26, w: 936 },
                  },
            ),
      ),
      ...(isOpen
        ? []
        : [
            stack(
              'result',
              wide
                ? { x: margin, y: 620, w: 760, h: 324 }
                : { x: margin, y: 535, w: 380, h: 350 },
              [
                text('points', said.points, wide ? 230 : 200, {
                  w: wide ? 700 : 350,
                  lineHeight: 1,
                }),
                text('lead', said.lead, wide ? 42 : 38, {
                  w: wide ? 700 : 350,
                  lines: wide ? 2 : 3,
                  lineHeight: 1.12,
                  marginTop: 14,
                  fontWeight: 600,
                }),
              ],
              wide ? { justify: 'end' } : {},
            ),
          ]),
      brand(margin, height, 47),
      contest(width - margin - 620, height - 82, 620),
    ];

    return finish(input, {
      elements: photos.photo ? withPhoto(photos.photo) : withoutPhoto(),
      parts: {
        flags: ['flag'],
        names: ['name'],
        pair: 'who',
        points: 'points',
        place: 'heading',
        lead: 'lead',
      },
    });
  },
};
