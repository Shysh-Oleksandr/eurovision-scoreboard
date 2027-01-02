import type { EventStage } from '@/models';
import { playSound } from '@/theme/sound/player';
import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';

/*
 * What the scoreboard's actions call when points are given
 * (docs/sound-library.md §4). The player is `src/theme/sound/player.ts`; the
 * moments that have a screen of their own are watched in
 * `src/theme/sound/moments.ts`.
 *
 * Haptics have their own cue points (src/native/haptics, docs/haptics.md).
 */

/**
 * Plays the theme's sound for a moment, if it has one and sound is on.
 * Theme previews pass `skip`.
 */
export function playThemeSound(
  event: ThemeSoundEventId,
  options?: { skip?: boolean },
): void {
  if (!options?.skip) playSound(event);
}

/** Jury points, except a 12 alone: its animation plays the 12's sound. */
export function playThemeSoundPointsAwardedIfNonDouze(
  isDouzeOnly: boolean,
): void {
  if (isDouzeOnly) return;
  playThemeSound('pointsAwarded');
}

/**
 * After a stage other than the last ends: the stage-complete sting. The
 * winner's sound waits for the winner to be shown (`useShowSound`): the final
 * televote reveal may still be running when the last stage ends.
 */
export function notifyThemeSoundStageFinished(currentStage: EventStage): void {
  if (currentStage.isLastStage) return;

  setTimeout(() => playThemeSound('stageComplete'), 1000);
}
