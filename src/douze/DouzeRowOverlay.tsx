'use client';
import { useTranslations } from 'next-intl';
import React, { useEffect, useRef, useState } from 'react';

import DouzeSpecPlayer from './DouzeSpecPlayer';
import type { DouzeOptions } from './options';
import { getDouzeSpec } from './registry';

import { useIsLowPerfDevice } from '@/hooks/useIsLowPerfDevice';
import { playHaptic } from '@/native/haptics';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { playThemeSound } from '@/theme/playThemeSound';
import type { DouzePointsAnimationMode } from '@/theme/types';

type Props = {
  mode: DouzePointsAnimationMode;
  /** A custom theme's changes to the animation (its options in the theme editor). */
  options?: DouzeOptions | null;
  /** The points just received (a 12 only counts if the points system says so). */
  pointsAmount: number;
  /**
   * Televote points: any number plays, without the 12's sound and haptic
   * (docs/televote-animation.md).
   */
  isTelevote?: boolean;
  /** A custom entry's chosen colours, used in place of its flag's. */
  entryColors?: readonly string[] | null;
  /**
   * The board is to move the row to a new place for this 12 (`when`
   * layers). Read once, as the 12 lands: the board moves it later.
   */
  rowMoves?: boolean;
  isThemePreview?: boolean;
  /** Holds this moment (ms) instead of playing: a still. */
  heldAtMs?: number;
};

/**
 * A spec-driven douze animation (douze/registry.ts) on a country row. Goes
 * in CountryItemBase's `renderOverlay` slot, next to the row's container,
 * which clips. Plays once per mount; the row's douze hook mounts it.
 */
const DouzeRowOverlay: React.FC<Props> = ({
  mode,
  options,
  pointsAmount,
  isTelevote = false,
  entryColors,
  rowMoves = false,
  isThemePreview = false,
  heldAtMs,
}) => {
  const t = useTranslations('simulation');
  // One run per mount, with the spec it started with. The player restarts
  // when its spec changes, and the theme editor's overlay stays mounted a
  // few seconds after its run: every option change played it at once, then
  // again when the preview's replay (a new 12, a new mount) came.
  const [spec] = useState(() => getDouzeSpec(mode, options));
  // Whether the row moves is known as the 12 lands; once the board has
  // moved it, the row is where it belongs and the prop turns false.
  const [movesRow] = useState(rowMoves);
  const isLowPerfDevice = useIsLowPerfDevice();
  const globalPointsSystem = useGeneralStore((state) => state.pointsSystem);
  const stageJuryOverride = useScoreboardStore((state) =>
    isThemePreview
      ? undefined
      : state.getCurrentStage()?.overrides?.pointsSystem?.pointsSystem,
  );
  const pointsSystem = stageJuryOverride ?? globalPointsSystem;
  const isDouzePoints =
    isThemePreview ||
    isTelevote ||
    pointsSystem.some(
      (point) => point.showDouzePoints && point.value === pointsAmount,
    );
  const playedRef = useRef(false);

  useEffect(() => {
    if (!spec || !isDouzePoints || isTelevote || playedRef.current) return;

    playedRef.current = true;
    playThemeSound('douzePoints', { skip: isThemePreview });
    if (!isThemePreview) playHaptic({ id: 'douzeBloom', variant: 'sweep' });
  }, [spec, isDouzePoints, isTelevote, isThemePreview]);

  if (!spec || !isDouzePoints) return null;

  return (
    <DouzeSpecPlayer
      spec={spec}
      lite={isLowPerfDevice}
      entryColors={entryColors}
      rowMoves={movesRow}
      heldAtMs={heldAtMs}
      pointsLabel={t('douzePoints', { count: pointsAmount })}
    />
  );
};

export default DouzeRowOverlay;
