import { create } from 'zustand';

import {
  stopSoundPreview,
  useSoundPreviewStore,
} from '@/soundLibrary/previewPlayer';
import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';
import type { SetSound } from '@/types/soundSuggestions';

/*
 * Plays a whole set in the show's order, each sound for as long as fans hear
 * it, so one press tells the admin what a show with it is like.
 */

/** Seconds each moment lasts in a presentation at the default speed. */
const MOMENT_SECONDS: Record<ThemeSoundEventId, number> = {
  simulationBackground: 5,
  stageStart: 5,
  flagParade: 6,
  voteIntro: 2,
  pointsAwarded: 3,
  douzePoints: 6,
  newLeader: 3,
  juryVoteOver: 5,
  televotePointsReveal: 2.5,
  qualifierReveal: 3,
  qualifierPicked: 2.5,
  stageComplete: 6,
  finalReveal: 8,
  winner: 10,
};
const FADE_SECONDS = 0.5;

/** How much of a sound is heard at its moment. */
export const heardSeconds = ({ moment, durationMs }: SetSound) =>
  Math.min(MOMENT_SECONDS[moment], (durationMs ?? Infinity) / 1000);

interface SetPlayerState {
  /** The set that plays; null when none does. */
  id: string | null;
  index: number;
  /** 0–1 of the current sound's heard part. */
  progress: number;
}

export const useSetPlayerStore = create<SetPlayerState>(() => ({
  id: null,
  index: 0,
  progress: 0,
}));

let audio: HTMLAudioElement | null = null;
let frame = 0;
let run = 0;

export const stopSet = () => {
  run += 1;
  cancelAnimationFrame(frame);
  audio?.pause();
  if (useSetPlayerStore.getState().id !== null) {
    useSetPlayerStore.setState({ id: null, index: 0, progress: 0 });
  }
};

// One sound at a time on the page, whoever plays it.
useSoundPreviewStore.subscribe(({ id }, before) => {
  if (id !== null && id !== before.id) stopSet();
});

const playFrom = (id: string, sounds: readonly SetSound[], index: number) => {
  const sound = sounds[index];

  if (!sound) {
    stopSet();

    return;
  }

  audio ??= new Audio();
  run += 1;
  cancelAnimationFrame(frame);

  const player = audio;
  const current = run;
  const seconds = heardSeconds(sound);
  const next = () => {
    if (current === run) playFrom(id, sounds, index + 1);
  };
  const follow = () => {
    if (current !== run) return;

    const left = seconds - player.currentTime;

    if (left <= 0) {
      next();

      return;
    }
    player.volume = Math.min(1, left / FADE_SECONDS);
    useSetPlayerStore.setState({ progress: player.currentTime / seconds });
    frame = requestAnimationFrame(follow);
  };

  player.volume = 1;
  player.onended = next;
  // One that doesn't load doesn't end the show.
  player.onerror = next;
  player.src = sound.url;
  useSetPlayerStore.setState({ id, index, progress: 0 });
  player.play().then(follow).catch(next);
};

/** Plays the set from one of its sounds. */
export const playSet = (id: string, sounds: readonly SetSound[], index = 0) => {
  stopSoundPreview();
  playFrom(id, sounds, index);
};

export const toggleSet = (id: string, sounds: readonly SetSound[]) => {
  if (useSetPlayerStore.getState().id === id) stopSet();
  else playSet(id, sounds);
};
