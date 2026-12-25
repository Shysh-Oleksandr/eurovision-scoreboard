import type { ItemState } from '@/theme/types';

/**
 * The place number box's colour classes per row state. Written out in full
 * so Tailwind keeps them.
 */
const STATE_PLACE_CLASSES: Record<ItemState, { bg: string; text: string }> = {
  jury: {
    bg: 'bg-countryItem-juryPlaceContainerBg',
    text: 'text-countryItem-juryPlaceText',
  },
  televoteUnfinished: {
    bg: 'bg-countryItem-televoteUnfinishedPlaceContainerBg',
    text: 'text-countryItem-televoteUnfinishedPlaceText',
  },
  televoteActive: {
    bg: 'bg-countryItem-televoteActivePlaceContainerBg',
    text: 'text-countryItem-televoteActivePlaceText',
  },
  televoteFinished: {
    bg: 'bg-countryItem-televoteFinishedPlaceContainerBg',
    text: 'text-countryItem-televoteFinishedPlaceText',
  },
  unqualified: {
    bg: 'bg-countryItem-unqualifiedPlaceContainerBg',
    text: 'text-countryItem-unqualifiedPlaceText',
  },
};

const LEADER_BG = 'bg-countryItem-leaderPlaceContainerBg';
const LEADER_TEXT = 'text-countryItem-leaderPlaceText';

/**
 * States that show the leader's colour. The row being given televote
 * points keeps its highlight, and a non-qualifier is never first.
 */
const LEADER_STATES: ReadonlySet<ItemState> = new Set([
  'jury',
  'televoteUnfinished',
  'televoteFinished',
]);

/** First place once it has points: at 0 points the order means nothing. */
export const isLeaderPlace = (index: number, points: number) =>
  index === 0 && points > 0;

export interface PlaceColors {
  /** `bg-…` and `text-…` classes for the box. */
  className: string;
  /** The text colour's token, without the `countryItem.` group. */
  textToken: string;
}

/**
 * The place box's colours. The leader takes `leaderPlaceContainerBg` (and
 * `leaderPlaceText`) only where the theme or its overrides set one, so a
 * theme without the field looks as it always did.
 *
 * @param lookup the theme's colours merged with the custom theme's
 *   overrides (`buildBackgroundColorLookup`).
 */
export function resolvePlaceColors(
  state: ItemState,
  isLeader: boolean,
  lookup: Record<string, string> | null,
): PlaceColors {
  const own = STATE_PLACE_CLASSES[state];
  const ownTextToken = `${state}PlaceText`;

  if (
    !isLeader ||
    !LEADER_STATES.has(state) ||
    !lookup?.['countryItem.leaderPlaceContainerBg']
  ) {
    return { className: `${own.bg} ${own.text}`, textToken: ownTextToken };
  }

  const hasLeaderText = Boolean(lookup['countryItem.leaderPlaceText']);

  return {
    className: `${LEADER_BG} ${hasLeaderText ? LEADER_TEXT : own.text}`,
    textToken: hasLeaderText ? 'leaderPlaceText' : ownTextToken,
  };
}
