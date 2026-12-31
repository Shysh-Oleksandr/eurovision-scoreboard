import { useCallback, useEffect, useRef } from 'react';

import type { SoundSlots } from '../sounds/soundSlots';

import type { PreviewView } from './previewBoardRows';

import {
  stopSoundPreview,
  toggleSoundPreview,
} from '@/soundLibrary/previewPlayer';
import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';

/** The sound that goes with points given on the preview. */
export const soundMomentOf = (
  points: number,
  view: PreviewView,
): ThemeSoundEventId =>
  view === 'televote'
    ? 'televotePointsReveal'
    : points === 12
    ? 'douzePoints'
    : 'pointsAwarded';

/**
 * The draft's own sounds with the points given on the preview, in the Sound
 * section (`sounds` given). Through the library's preview player, so one
 * plays at a time; a moment without a sound stops the one before.
 */
export const usePreviewSounds = (sounds: SoundSlots | undefined) => {
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const isOn = !!sounds;

  useEffect(() => {
    if (!isOn) return undefined;

    return () => {
      clearTimeout(timerRef.current);
      stopSoundPreview();
    };
  }, [isOn]);

  return useCallback(
    (points: number, view: PreviewView) => {
      if (!sounds) return;
      clearTimeout(timerRef.current);
      stopSoundPreview();

      const slot = sounds[soundMomentOf(points, view)];
      const source = slot?.file ?? slot?.url;

      if (!source) return;

      const play = () => toggleSoundPreview('preview', source);

      if (slot?.delayMs) timerRef.current = setTimeout(play, slot.delayMs);
      else play();
    },
    [sounds],
  );
};
