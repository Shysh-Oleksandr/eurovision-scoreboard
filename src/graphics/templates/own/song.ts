import {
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
} from './parts';
import type { OwnDesign, OwnInput } from './types';

interface Sizes {
  w: number;
  /** The heart beside the name. */
  heart: number;
  title: number;
  titleHeight: number;
  artist: number;
}

/**
 * The title as large as it fits, who sings it and for whom. Without a song
 * the country takes its place.
 */
const wordsOf = ({ facts, entry, typed }: OwnInput, s: Sizes) => {
  const who = entry ?? facts.host;
  const title = typed.song ?? who.song ?? '';
  const artist = typed.artist ?? who.artist ?? '';
  const mark = (size: number) => heart(who, 0, 0, size, facts.whiteHearts);
  const name = (size: number, over: Parameters<typeof text>[3]) =>
    text('name', who.name, size, over);
  const isKnown = !!(title.trim() || artist.trim());

  return [
    ...(isKnown
      ? [
          stack(
            'who',
            { w: s.w, h: s.heart },
            [mark(s.heart), name(s.heart * 0.56, { w: s.w - s.heart - 30 })],
            { direction: 'row', align: 'center', gap: s.heart * 0.16 },
          ),
        ]
      : [
          mark(s.heart * 2.2),
          name(Math.min(300, s.title * 1.4), {
            w: s.w,
            lines: 2,
            maxHeight: s.titleHeight,
            lineHeight: 1.01,
            marginTop: 20,
          }),
        ]),
    text('song', title, s.title, {
      w: s.w,
      lines: 3,
      maxHeight: s.titleHeight,
      lineHeight: 0.98,
      marginTop: 24,
    }),
    text('artist', artist, s.artist, {
      w: s.w,
      lines: 2,
      marginTop: 26,
      fontWeight: 500,
    }),
  ];
};

const seeThrough = (share: number) =>
  `color-mix(in srgb, ${BG} ${share}%, transparent)`;
const CLEAR = seeThrough(0);

/** An entry: its number, country, title and artist. */
export const song: OwnDesign = {
  id: 'song',
  kind: 'song-card',
  shapes: ['wide', 'portrait'],
  backgrounds: ['flag', 'theme', 'picture'],
  country: (facts, lastPicked) => lastPicked ?? facts.host,
  labels: { contest: 'contest' },
  photos: () => ['photo'],
  build: (input) => {
    const { facts, photos, choices } = input;
    const { number } = input.entry ?? facts.host;
    const wide = choices.shape === 'wide';
    const { width, height } = SIZES[choices.shape];
    const margin = wide ? 96 : 72;
    const { photo } = photos;
    const scale = pointsScale({
      from: 'right',
      box: wide
        ? photo
          ? { x: 1500, y: 0, w: 420, h: height }
          : { x: 620, y: 0, w: 1300, h: height }
        : photo
        ? { x: 700, y: 0, w: 380, h: 660 }
        : { x: 330, y: 0, w: 750, h: 760 },
      colors: FLAG_BARS,
      isRound: isRoundTheme(input),
    });
    const behind = !photo
      ? []
      : wide
      ? [
          image('photo', photo, { x: 0, y: 0, w: width, h: height }),
          fade(
            'photo-fade',
            { x: 0, y: 0, w: 1500, h: height },
            `linear-gradient(90deg, ${BG} 14%, ${seeThrough(
              72,
            )} 52%, ${CLEAR} 100%)`,
          ),
        ]
      : [
          image('photo', photo, { x: 0, y: 0, w: width, h: 1000 }),
          fade(
            'photo-fade',
            { x: 0, y: 380, w: width, h: 622 },
            `linear-gradient(180deg, ${CLEAR}, ${seeThrough(70)} 42%, ${BG})`,
          ),
          // Under the number, whatever the photo is like up there.
          fade(
            'photo-top',
            { x: 0, y: 0, w: width, h: 380 },
            `linear-gradient(180deg, ${seeThrough(66)}, ${seeThrough(
              44,
            )} 50%, ${CLEAR})`,
          ),
        ];

    return finish(input, {
      elements: [
        ...behind,
        ...scale,
        text('number', number === undefined ? '' : String(number), 230, {
          x: margin,
          y: wide ? 72 : 64,
          w: 420,
          lineHeight: 0.9,
        }),
        stack(
          'words',
          wide
            ? { x: margin, y: 330, w: 1180, h: 570 }
            : { x: margin, y: 560, w: 936, h: 635 },
          wordsOf(
            input,
            wide
              ? {
                  w: 1180,
                  heart: 130,
                  title: 210,
                  titleHeight: 306,
                  artist: 60,
                }
              : {
                  w: 936,
                  heart: 140,
                  title: 190,
                  titleHeight: 380,
                  artist: 60,
                },
          ),
          { justify: 'end' },
        ),
        brand(margin, height, wide ? margin : margin - 8),
        text('contest', facts.contest, 32, {
          fontWeight: 600,
          lineHeight: 1.2,
          ...(wide
            ? { x: 480, y: height - margin - 36, w: 520 }
            : {
                x: 460,
                y: height - margin - 28,
                w: 548,
                align: 'right' as const,
              }),
        }),
      ],
      parts: {
        flags: ['flag'],
        names: ['name'],
        number: 'number',
        artist: 'artist',
        song: 'song',
      },
    });
  },
};
