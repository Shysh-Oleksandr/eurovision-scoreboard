import type { EventStage } from '@/models';
import { useGeneralStore } from '@/state/generalStore';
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

/** True if this point value is the animated “douze” tier in the active televote points system. */
export function isVotingPointsValueDouzeTier(points: number): boolean {
  if (points <= 0) return false;
  const { pointsSystem, televotePointsSystem, settings } =
    useGeneralStore.getState();
  const effectiveSystem = settings.splitPointsSystem
    ? televotePointsSystem
    : pointsSystem;

  return effectiveSystem.some((p) => p.value === points && p.showDouzePoints);
}

/** Jury / combined-style point lines only; not televote reveal. */
export function playThemeSoundPointsAwardedIfNonDouze(
  isDouzeOnly: boolean,
): void {
  if (isDouzeOnly) return;
  playThemeSound('pointsAwarded');
}

/** Televote point reveal (per country or bulk finish); skip when value is the douze tier. */
export function playThemeSoundTelevoteRevealIfNonDouze(
  isDouzeOnly: boolean,
): void {
  if (isDouzeOnly) return;
  playThemeSound('televotePointsReveal');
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
