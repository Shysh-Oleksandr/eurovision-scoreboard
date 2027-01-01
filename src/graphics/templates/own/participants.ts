import type { ParticipantsElement } from '../../model/design';
import { isInStatus, readStatus } from '../../model/entryStatuses';

import { contestEntries, knownStatuses } from './participation';
import {
  brand,
  finish,
  INK,
  isRoundTheme,
  pointsScale,
  SIZES,
  stack,
  text,
  THEME_BARS,
} from './parts';
import type { OwnDesign, OwnInput } from './types';

/** The heading and the contest's name over a list. */
export const listHeading = (
  box: { x: number; y: number; w: number; h: number },
  title: { words: string; size: number; w: number },
  contest: { words: string; size: number },
) =>
  stack('words', box, [
    text('title', title.words, title.size, {
      w: title.w,
      lineHeight: 0.98,
    }),
    text('contest', contest.words, contest.size, {
      w: title.w,
      marginTop: 14,
      fontWeight: 500,
    }),
  ]);

const listOf = (
  over: Partial<ParticipantsElement> & { w: number; h: number },
): ParticipantsElement => ({
  id: 'who',
  type: 'participants',
  x: 0,
  y: 0,
  rotation: 0,
  opacity: 1,
  locked: false,
  hidden: false,
  flagStyle: 'heart',
  use2026WhiteHeart: false,
  paddingY: 0,
  ink: INK,
  ...over,
});

/** Everyone who takes part, as pills as wide as their names. */
export const participants: OwnDesign = {
  id: 'participants',
  kind: 'participants',
  shapes: ['portrait', 'wide'],
  backgrounds: ['bright', 'dark', 'picture'],
  labels: { title: 'heading', contest: 'contest' },
  hasData: true,
  build: (input) => {
    const { facts, words, choices } = input;
    const wide = choices.shape === 'wide';
    const { height } = SIZES[choices.shape];
    const margin = wide ? 96 : 72;

    return finish(input, {
      elements: [
        ...pointsScale({
          from: 'right',
          box: wide
            ? { x: 1120, y: 0, w: 800, h: 290 }
            : { x: 640, y: 0, w: 440, h: 300 },
          colors: THEME_BARS,
          isRound: isRoundTheme(input),
        }),
        listHeading(
          wide
            ? { x: margin, y: 76, w: 1000, h: 230 }
            : { x: margin, y: 72, w: 800, h: 240 },
          {
            words: words('participants.title', {
              count: contestEntries(facts).length,
            }),
            size: wide ? 130 : 110,
            w: wide ? 1000 : 640,
          },
          { words: facts.contest, size: wide ? 50 : 46 },
        ),
        listOf({
          align: 'start',
          use2026WhiteHeart: facts.whiteHearts,
          ...(wide
            ? { x: margin, y: 320, w: 1740, h: 610 }
            : { x: margin, y: 320, w: 972, h: 900 }),
        }),
        brand(margin, height, margin),
      ],
    });
  },
};

/** The statuses shown: the fan's, else what's known of the edition. */
export const statusesOf = ({
  facts,
  lists,
}: Pick<OwnInput, 'facts' | 'lists'>) => {
  const known = knownStatuses(facts);

  return {
    statuses: lists.statuses ?? known.statuses,
    extra: lists.extra ?? known.extra,
  };
};

/** "36 are in", "16 are in so far", "25 countries". */
const headingOf = (input: OwnInput) => {
  const { statuses, extra } = statusesOf(input);
  const all = [
    ...contestEntries(input.facts).map((e) =>
      readStatus(statuses, e.code, 'in'),
    ),
    ...extra.map((e) => readStatus(statuses, e.code, 'out')),
  ];
  const count = all.filter(isInStatus).length;

  if (all.includes('maybe')) return input.words('status.soFar', { count });

  return count === all.length
    ? input.words('participants.title', { count })
    : input.words('status.in', { count });
};

/** Who's in and who's out: hearts, as large as fit. */
export const status: OwnDesign = {
  id: 'status',
  kind: 'participants',
  shapes: ['portrait', 'wide'],
  backgrounds: ['bright', 'dark', 'picture'],
  labels: { title: 'heading', contest: 'contest' },
  build: (input) => {
    const { facts, words, choices } = input;
    const wide = choices.shape === 'wide';
    const { height } = SIZES[choices.shape];
    const margin = wide ? 96 : 72;

    return finish(input, {
      elements: [
        ...pointsScale({
          from: 'right',
          box: wide
            ? { x: 1120, y: 0, w: 800, h: 230 }
            : { x: 640, y: 0, w: 440, h: 270 },
          colors: THEME_BARS,
          isRound: isRoundTheme(input),
        }),
        listHeading(
          wide
            ? { x: margin, y: 60, w: 1000, h: 200 }
            : { x: margin, y: 64, w: 800, h: 230 },
          {
            words: headingOf(input),
            size: 110,
            w: wide ? 1000 : 640,
          },
          { words: facts.contest, size: wide ? 46 : 44 },
        ),
        listOf({
          look: 'hearts',
          names: choices.names,
          ...statusesOf(input),
          labels: {
            newTag: words('status.newTag'),
            backTag: words('status.backTag'),
            new: words('status.new'),
            back: words('status.back'),
            maybe: words('status.maybe'),
            out: words('status.out'),
          },
          use2026WhiteHeart: facts.whiteHearts,
          ...(wide
            ? { x: 84, y: 262, w: 1752, h: 672 }
            : { x: 58, y: 276, w: 964, h: 950 }),
        }),
        brand(margin, height, wide ? 60 : 56),
      ],
    });
  },
};
