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
  /** 0 until the file says. */
  durationMs: number;
}

export const useSoundPreviewStore = create<PreviewState>(() => ({
  id: null,
  progress: 0,
  durationMs: 0,
}));

let audio: HTMLAudioElement | null = null;
let objectUrl: string | null = null;
let frame = 0;
/** Each start gets its own number, so a late answer of an old one is ignored. */
let run = 0;
/** Where to go (0–1) once the file says how long it is. */
let seekTo: number | null = null;

const hasLength = (player: HTMLAudioElement) =>
  Number.isFinite(player.duration) && player.duration > 0;

const release = () => {
  cancelAnimationFrame(frame);
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = null;
};

export const stopSoundPreview = () => {
  run += 1;
  seekTo = null;
  audio?.pause();
  release();
  if (useSoundPreviewStore.getState().id !== null) {
    useSoundPreviewStore.setState({ id: null, progress: 0, durationMs: 0 });
  }
};

const applySeek = (player: HTMLAudioElement) => {
  if (seekTo === null || !hasLength(player)) return;
  // The very end would stop it at once.
  player.currentTime = Math.min(seekTo, 0.995) * player.duration;
  seekTo = null;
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
  player.onloadedmetadata = () => {
    if (current === run) applySeek(player);
  };
  useSoundPreviewStore.setState({ id, progress: 0, durationMs: 0 });

  const follow = () => {
    if (current !== run) return;

    // While it's on its way to a place, the place is shown.
    if (seekTo === null && hasLength(player)) {
      useSoundPreviewStore.setState({
        progress: player.currentTime / player.duration,
        durationMs: player.duration * 1000,
      });
    }
    frame = requestAnimationFrame(follow);
  };

  player.play().then(follow).catch(fail);
};

/** Goes to a place in the sound (0–1), and plays it from there if it's silent. */
export const seekSoundPreview = (
  id: string,
  source: SoundSource,
  position: number,
  onError?: () => void,
) => {
  if (useSoundPreviewStore.getState().id !== id) {
    toggleSoundPreview(id, source, onError);
  }
  seekTo = Math.min(1, Math.max(0, position));
  useSoundPreviewStore.setState({ progress: seekTo });
  if (audio) applySeek(audio);
};

/** Stops the preview when the screen that started it closes. */
export const useStopPreviewOnUnmount = () =>
  useEffect(() => stopSoundPreview, []);
