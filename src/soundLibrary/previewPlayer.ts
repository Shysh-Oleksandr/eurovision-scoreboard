import { useEffect } from 'react';
import { create } from 'zustand';

/*
 * The one player behind every play button of the sound library, the theme
 * editor and the admin page: starting a sound stops the one before. A button
 * is known by its id (its row, not its sound), so the same sound in two rows
 * lights up only where it was pressed.
 */

export type SoundSource = string | File;

interface PreviewState {
  /** The play button that started the sound; null when nothing plays. */
  id: string | null;
  /** 0–1. */
  progress: number;
}

export const useSoundPreviewStore = create<PreviewState>(() => ({
  id: null,
  progress: 0,
}));

let audio: HTMLAudioElement | null = null;
let objectUrl: string | null = null;
let frame = 0;
/** Each start gets its own number, so a late answer of an old one is ignored. */
let run = 0;

const release = () => {
  cancelAnimationFrame(frame);
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = null;
};

export const stopSoundPreview = () => {
  run += 1;
  audio?.pause();
  release();
  if (useSoundPreviewStore.getState().id !== null) {
    useSoundPreviewStore.setState({ id: null, progress: 0 });
  }
};

/** Plays the sound from its start, or stops it when this button plays it. */
export const toggleSoundPreview = (
  id: string,
  source: SoundSource,
  onError?: () => void,
) => {
  const wasPlaying = useSoundPreviewStore.getState().id === id;

  stopSoundPreview();
  if (wasPlaying) return;

  // One element for all of them: iOS lets a tapped element play again later.
  audio ??= new Audio();

  const player = audio;
  const current = run;
  const fail = () => {
    if (current !== run) return;

    stopSoundPreview();
    onError?.();
  };

  if (typeof source !== 'string') objectUrl = URL.createObjectURL(source);
  player.src = typeof source === 'string' ? source : objectUrl!;
  player.onended = () => {
    if (current === run) stopSoundPreview();
  };
  player.onerror = fail;
  useSoundPreviewStore.setState({ id, progress: 0 });

  const follow = () => {
    if (current !== run) return;

    const { currentTime, duration } = player;

    useSoundPreviewStore.setState({
      progress:
        Number.isFinite(duration) && duration ? currentTime / duration : 0,
    });
    frame = requestAnimationFrame(follow);
  };

  player.play().then(follow).catch(fail);
};

/** Stops the preview when the screen that started it closes. */
export const useStopPreviewOnUnmount = () =>
  useEffect(() => stopSoundPreview, []);
