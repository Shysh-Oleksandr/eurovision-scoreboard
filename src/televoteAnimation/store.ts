import { create } from 'zustand';

import { getTelevoteTimings } from './timings';

import { useGeneralStore } from '@/state/generalStore';
import type { ScoreboardState } from '@/state/scoreboard/types';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { resolveThemeSpecificsForGeneralState } from '@/theme/themeSpecifics';

/*
 * The theme's 12 points animation for a country's televote points
 * (docs/televote-animation.md): which rows play it, and until when whatever
 * comes next waits.
 *
 * It's only a view, so it's never saved, never in the undo history and gone
 * after a reload; whatever takes the points away takes it away too.
 */

export interface TelevoteAward {
  points: number;
  /** The row goes to a new place for it. */
  moves: boolean;
  /** From the points until the animation is over and the row is in place. */
  playMs: number;
  /**
   * The row's animation is on, as `showDouzePointsAnimation` is for a 12.
   * Later than the points where the board moves the row first; off again
   * before the animation has left (`useDouzePointsAnimation`).
   */
  isUp: boolean;
}

interface TelevoteAnimationState {
  /** By country. Points given quickly can have several rows playing. */
  awards: Readonly<Record<string, TelevoteAward>>;
}

const NO_AWARDS: TelevoteAnimationState['awards'] = {};

export const useTelevoteAnimationStore = create<TelevoteAnimationState>(() => ({
  awards: NO_AWARDS,
}));

const store = useTelevoteAnimationStore;

/** What the store doesn't show: when each ends, and what it's for. */
interface Running {
  endsAt: number;
  timers: ReturnType<typeof setTimeout>[];
  stageId: string;
  televotePoints: number;
}

const running = new Map<string, Running>();
let stopWatching: (() => void) | null = null;

/** At least one row is playing: the next country and the winner wait. */
export const selectIsTelevotePlaying = (state: TelevoteAnimationState) =>
  state.awards !== NO_AWARDS;

/** How long until every row is done (ms), 0 with none playing. */
export const getTelevoteAnimationLeftMs = () => {
  const ends = [...running.values()].map(({ endsAt }) => endsAt);

  return ends.length ? Math.max(0, Math.max(...ends) - Date.now()) : 0;
};

const drop = (codes: readonly string[]) => {
  if (!codes.length) return;

  const awards = { ...store.getState().awards };

  codes.forEach((code) => {
    running.get(code)?.timers.forEach(clearTimeout);
    running.delete(code);
    delete awards[code];
  });
  if (!running.size) {
    stopWatching?.();
    stopWatching = null;
  }
  store.setState({ awards: running.size ? awards : NO_AWARDS });
};

/** The points are still there, on the stage the board shows. */
const isStillGiven = (
  state: ScoreboardState,
  code: string,
  { stageId, televotePoints }: Running,
) =>
  state.currentStageId === stageId &&
  (!state.viewedStageId || state.viewedStageId === stageId) &&
  !state.showAllParticipants &&
  !!state.eventStages
    .find((stage) => stage.id === stageId)
    ?.countries.some(
      (country) =>
        country.code === code &&
        country.isVotingFinished &&
        country.televotePoints === televotePoints,
    );

const setUp = (code: string, isUp: boolean) => {
  const { awards } = store.getState();

  if (!awards[code] || awards[code].isUp === isUp) return;

  store.setState({ awards: { ...awards, [code]: { ...awards[code], isUp } } });
};

/** The row has shown it long enough: it may leave. */
export const hideTelevoteAnimation = (code: string) => setUp(code, false);

interface Award {
  stageId: string;
  code: string;
  points: number;
  /** The country's televote points with these in them. */
  televotePoints: number;
  moves: boolean;
}

/**
 * Right before the scoreboard gets the points, so what watches it for the
 * next screen already knows how long to wait.
 */
export const startTelevoteAnimation = ({
  stageId,
  code,
  points,
  televotePoints,
  moves,
}: Award) => {
  const general = useGeneralStore.getState();

  if (points <= 0 || !general.settings.animateTelevotePoints) return;

  const { startMs, playMs } = getTelevoteTimings(
    resolveThemeSpecificsForGeneralState(general),
    moves,
  );

  running.get(code)?.timers.forEach(clearTimeout);
  running.set(code, {
    endsAt: Date.now() + playMs,
    timers: [
      ...(startMs ? [setTimeout(() => setUp(code, true), startMs)] : []),
      setTimeout(() => drop([code]), playMs),
    ],
    stageId,
    televotePoints,
  });
  store.setState(({ awards }) => ({
    awards: { ...awards, [code]: { points, moves, playMs, isUp: !startMs } },
  }));
  stopWatching ??= useScoreboardStore.subscribe((state) => {
    drop(
      [...running]
        .filter(([code, award]) => !isStillGiven(state, code, award))
        .map(([code]) => code),
    );
  });
};

/**
 * A presentation shows one country at a time: the next one waits for the
 * animation. By hand it doesn't, since it says whose points are typed.
 */
export const useHoldsNextCountry = () => {
  const isPlaying = useTelevoteAnimationStore(selectIsTelevotePlaying);
  const isPresenting = useGeneralStore(
    (state) => state.presentationSettings.isPresenting,
  );

  return isPlaying && isPresenting;
};
