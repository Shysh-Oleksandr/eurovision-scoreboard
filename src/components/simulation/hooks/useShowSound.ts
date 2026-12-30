import { useEffect, useRef } from 'react';

import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { watchSoundMoments } from '@/theme/sound/moments';
import { loadOfficialSounds } from '@/theme/sound/officialSoundsStore';
import {
  endWinnerSound,
  playSound,
  prepareSounds,
  stopAllSounds,
  stopEffects,
  syncMusic,
} from '@/theme/sound/player';
import { getEffectUrls, useThemeSoundState } from '@/theme/sound/source';

/**
 * A show's sound (docs/sound-library.md): loads the theme's effects when it
 * starts, loops its music, watches the moments with a screen of their own and
 * plays the winner's sound when the winner is shown. `celebrationOpen` is the
 * gate the confetti, the winner popup and the haptic share: the final reveal
 * has finished, or there is none.
 */
export function useShowSound(isShowOn: boolean, celebrationOpen: boolean) {
  const { isOn, soundsKey } = useThemeSoundState();
  const musicVolume = useGeneralStore(
    (state) => state.settings.themeAmbienceVolume,
  );
  const winnerCode = useScoreboardStore(
    (state) => state.winnerCountry?.code ?? null,
  );
  const isWinnerAnimationAlreadyDisplayed = useScoreboardStore(
    (state) => state.isWinnerAnimationAlreadyDisplayed,
  );
  const celebratedCodeRef = useRef<string | null>(null);

  useEffect(() => {
    if (isShowOn) void loadOfficialSounds();
  }, [isShowOn]);

  useEffect(() => {
    if (!isOn) stopEffects();
    prepareSounds(isShowOn && isOn ? getEffectUrls() : []);
  }, [isShowOn, isOn, soundsKey]);

  useEffect(() => {
    syncMusic(isShowOn);
  }, [isShowOn, isOn, soundsKey, musicVolume]);

  useEffect(() => (isShowOn ? watchSoundMoments() : undefined), [isShowOn]);

  useEffect(() => stopAllSounds, []);

  useEffect(() => {
    if (!winnerCode) {
      celebratedCodeRef.current = null;
      endWinnerSound();

      return;
    }
    if (!celebrationOpen || isWinnerAnimationAlreadyDisplayed) return;
    if (celebratedCodeRef.current === winnerCode) return;

    celebratedCodeRef.current = winnerCode;
    playSound('winner');
  }, [winnerCode, celebrationOpen, isWinnerAnimationAlreadyDisplayed]);
}
