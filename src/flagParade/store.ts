import { create } from 'zustand';

import { canPlayByHand, getParadeEntries, startsByItself } from './rules';
import { resolveFlagParade } from './settings';
import { BOARD_MS, CARD_MS, getParadeSpeed, getWayOutMs } from './timings';

import { getStepMs } from '@/boardScreens/pace';
import {
  hasBoardScreen,
  leaveBoard,
  takeBoard,
  watchVote,
} from '@/boardScreens/store';
import type { Country, EventStage } from '@/models';
import { playHaptic } from '@/native/haptics';
import { currentEntrySong } from '@/state/contestSongs';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { resolveThemeSpecificsForGeneralState } from '@/theme/themeSpecifics';
import { pickVoteIntroLook, VoteIntroLook } from '@/voteIntro/looks';

/*
 * The flag parade and its sequence (docs/flag-parade.md §3): every entry of
 * the stage on a card of its own, in the board's place, before the first
 * points.
 *
 * It gives nothing and is never saved, never in the undo history and gone
 * after a reload. Whatever changes the vote under it takes it away.
 */

export interface ParadeEntry {
  entry: Country;
  number: number | null;
  artist?: string;
  song?: string;
}

export interface Parade {
  /** One per parade. */
  key: number;
  look: VoteIntroLook;
  entries: ParadeEntry[];
}

interface FlagParadeState {
  parade: Parade | null;
  /** The card that's up, and how fast it plays. */
  index: number;
  speed: number;
  /** Paused: the card stays until Present, or a tap. */
  isHeld: boolean;
  /**
   * `board`: the last card is on its way out, then everyone stands at 0 for a
   * moment, before a presentation goes on.
   */
  phase: 'cards' | 'board';
  /** How the last one ended: played (or skipped), or taken away. */
  outcome: 'done' | 'dropped';
}

const IDLE: FlagParadeState = {
  parade: null,
  index: 0,
  speed: 1,
  isHeld: false,
  phase: 'cards',
  outcome: 'done',
};

export const useFlagParadeStore = create<FlagParadeState>(() => IDLE);

const store = useFlagParadeStore;

/** `done`: the vote goes on. Otherwise it was taken away. */
type OnEnd = (done: boolean) => void;

let timer: ReturnType<typeof setTimeout> | null = null;
let cardStartedAt = 0;
let stopWatching: (() => void) | null = null;
let onEnd: OnEnd | null = null;
let openedCount = 0;

/** The start of a stage: Restart and a loaded contest are others. */
const readStart = () => {
  const { startCounter, restartCounter, getCurrentStage } =
    useScoreboardStore.getState();
  const stage = getCurrentStage();

  return [startCounter, restartCounter, stage?.id, stage?.votingCountries];
};
/** The one that has had its parade. */
let playedStart: unknown[] = [];

const hasPlayed = () => readStart().every((part, i) => part === playedStart[i]);

const setTimer = (ms: number, run: () => void) => {
  if (timer) clearTimeout(timer);
  timer = setTimeout(run, ms);
};

const clearTimer = () => {
  if (timer) clearTimeout(timer);
  timer = null;
};

export const isFlagParadeUp = () => store.getState().parade !== null;

const isPresenting = () =>
  useGeneralStore.getState().presentationSettings.isPresenting;

const readSpeed = () => {
  const { presentationSettings } = useGeneralStore.getState();

  return getParadeSpeed(
    presentationSettings.isPresenting
      ? getStepMs(presentationSettings.presentationSpeedSeconds)
      : null,
  );
};

const end = (outcome: FlagParadeState['outcome']) => {
  if (!isFlagParadeUp()) return;

  const callback = onEnd;

  onEnd = null;
  clearTimer();
  stopWatching?.();
  stopWatching = null;
  leaveBoard(cancelFlagParade);
  store.setState({ parade: null, isHeld: false, phase: 'cards', outcome });
  callback?.(outcome === 'done');
};

/** Takes it away: the vote under it has changed, or the board has gone. */
export function cancelFlagParade() {
  end('dropped');
}

/**
 * The card that's up uncovers the board. A presentation gives the board a
 * moment before it goes on; by hand, or paused, that's all.
 */
const finish = () => {
  const { parade, speed } = store.getState();

  if (!parade) return;
  if (!isPresenting()) {
    end('done');

    return;
  }

  store.setState({ phase: 'board', isHeld: false });
  setTimer(getWayOutMs(parade.look, speed) + BOARD_MS, () => end('done'));
};

const showNext = () => {
  const { parade, index } = store.getState();

  if (!parade) return;
  if (index >= parade.entries.length - 1) finish();
  else showCard(index + 1);
};

function showCard(index: number) {
  const speed = readSpeed();

  cardStartedAt = Date.now();
  store.setState({ index, speed });
  if (store.getState().isHeld) clearTimer();
  else setTimer(CARD_MS / speed, showNext);
}

/** A tap, Space: the next card, or on to the vote. True if it was up. */
export const skipParadeCard = (): boolean => {
  if (!isFlagParadeUp()) return false;
  if (store.getState().phase === 'board') end('done');
  else showNext();

  return true;
};

/** "Skip parade", Enter, Undo: all of it. */
export const skipFlagParade = () => {
  if (store.getState().phase === 'cards') finish();
  else end('done');
};

/** Pause: the card comes in and stays. */
export const pauseFlagParade = () => {
  const { parade, phase } = store.getState();

  if (!parade) return;
  // Whoever waited for its end has stopped.
  onEnd = null;
  if (phase === 'board') {
    end('done');

    return;
  }
  clearTimer();
  store.setState({ isHeld: true });
};

/**
 * Present: on with the next card, once this one has had its time. Pressed
 * during a parade started by hand, it goes on and the presentation follows.
 */
export const resumeFlagParade = () => {
  const { parade, isHeld, speed } = store.getState();

  if (!parade || !isHeld) return;

  store.setState({ isHeld: false });
  setTimer(
    Math.max(0, CARD_MS / speed - (Date.now() - cardStartedAt)),
    showNext,
  );
};

const open = (stage: EventStage) => {
  const general = useGeneralStore.getState();
  const entries = getParadeEntries(stage).map(({ entry, number }) => {
    const { artist, song } = currentEntrySong(entry.code) ?? {};

    return {
      entry,
      number,
      // A national final's entries have the artist for a name.
      artist: artist === entry.name ? undefined : artist,
      song,
    };
  });

  takeBoard(cancelFlagParade);
  openedCount += 1;
  playedStart = readStart();
  store.setState({
    ...IDLE,
    parade: {
      key: openedCount,
      look: pickVoteIntroLook(
        general.settings.voteIntroLook,
        resolveThemeSpecificsForGeneralState(general).voteIntroLook,
      ),
      entries,
    },
  });
  playHaptic({ id: 'snap' });
  stopWatching?.();

  const stopVote = watchVote(cancelFlagParade);
  // Someone withdrew meanwhile (docs/withdrawals.md).
  const codesOf = () =>
    useScoreboardStore
      .getState()
      .getCurrentStage()
      ?.countries.map(({ code }) => code)
      .join();
  const codes = codesOf();
  const stopEntries = useScoreboardStore.subscribe((state, before) => {
    if (state.eventStages !== before.eventStages && codesOf() !== codes) {
      cancelFlagParade();
    }
  });

  stopWatching = () => {
    stopVote();
    stopEntries();
  };
  showCard(0);
};

/**
 * A presentation's first step. False when there's none: turned off, already
 * played, not for this stage, the vote has started, or no board to stand in
 * for (the classic layout, the JESC 2024 reveal, Pick qualifiers). One that's
 * up already is the presentation's from now on.
 */
export const openFlagParade = (callback: OnEnd): boolean => {
  if (isFlagParadeUp()) {
    onEnd = callback;

    return true;
  }
  if (!hasBoardScreen() || hasPlayed()) return false;

  const state = useScoreboardStore.getState();
  const stage = state.getCurrentStage();
  const setting = resolveFlagParade(
    useGeneralStore.getState().settings.flagParade,
  );

  if (
    !canPlayByHand(stage, state) ||
    !startsByItself(setting, stage, state.realShow)
  ) {
    return false;
  }

  onEnd = callback;
  open(stage);

  return true;
};

/** "Play the flag parade": whatever the setting, until the first points. */
export const playFlagParade = () => {
  const state = useScoreboardStore.getState();
  const stage = state.getCurrentStage();

  if (isFlagParadeUp() || !hasBoardScreen() || !canPlayByHand(stage, state)) {
    return;
  }

  onEnd = null;
  open(stage);
};

/** Turned off while it's up: the vote goes on without it. */
useGeneralStore.subscribe((state, before) => {
  if (state.settings.flagParade === before.settings.flagParade) return;
  if (resolveFlagParade(state.settings.flagParade) === 'off') skipFlagParade();
});

/** The card that's up, for the window, the sheet and the stripe. */
export const useParadeCard = () => {
  const parade = useFlagParadeStore((state) => state.parade);
  const index = useFlagParadeStore((state) => state.index);

  return parade
    ? {
        entry: parade.entries[index].entry,
        index: index + 1,
        total: parade.entries.length,
      }
    : null;
};
