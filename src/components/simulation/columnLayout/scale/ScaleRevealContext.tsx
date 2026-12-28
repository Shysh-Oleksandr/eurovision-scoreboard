'use client';
import { useTranslations } from 'next-intl';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { useShallow } from 'zustand/shallow';

import { useSimViewStore } from '../simViewStore';

import {
  RevealModel,
  RevealSource,
  useRevealColumns,
} from '@/components/simulation/juryScaleReveal/useRevealColumns';
import type { Country } from '@/models';
import { StageVotingMode } from '@/models';
import { useShortcut } from '@/shortcuts/registry';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';

/**
 * How long what was given stays in the window before the next spokesperson
 * takes it: a 12's jury for a while, the countdown's last value a moment, so
 * the first one is up before it gives (a presentation's step is 2.5s).
 */
const HOLD_MS = { voter: 2400, value: 1300 };
/** How long "Belgium can't vote for itself" stays up. */
const REFUSAL_MS = 4500;

export interface ScaleReveal extends RevealModel {
  /** Whom or what the window shows (`useShownSource`). */
  shown: RevealSource | null;
  isOver: boolean;
  isCombined: boolean;
  /** The televote comes after the juries, not the results. */
  hasTelevoteNext: boolean;
  /** Why the last tap gave nothing, for a moment. */
  refusal: string | null;
  /** A tap on a bar: this country gets the next jury's points. */
  pick: (country: Country) => void;
}

const sourceKey = (source: RevealSource | null) => {
  if (!source) return '';

  return source.kind === 'value'
    ? `value-${source.points}`
    : `voter-${source.position}`;
};

/**
 * What the spokesperson window shows. In the countdown no single jury speaks,
 * so it's the value on the board (the next one before any). Then the
 * spokespersons: whoever just gave their 12 stays for a moment, and the next
 * one appears before giving theirs, as on air. Given by hand, a jury does
 * speak: the one whose points a tap gives.
 */
const useShownSource = ({
  latest,
  next,
  giver,
  isByHand,
}: RevealModel): RevealSource | null => {
  const latestKey = sourceKey(latest);
  const holdMs = HOLD_MS[latest?.kind ?? 'value'];
  const [seenKey, setSeenKey] = useState(latestKey);

  useEffect(() => {
    if (!latestKey) return undefined;

    const id = window.setTimeout(() => setSeenKey(latestKey), holdMs);

    return () => window.clearTimeout(id);
  }, [latestKey, holdMs]);

  return useMemo(() => {
    if (isByHand && giver) {
      return { kind: 'voter', voter: giver.voter, position: giver.position };
    }
    if (!next || !latest) return next ?? latest;
    if (next.kind === 'value') return latest;

    return seenKey === latestKey ? next : latest;
  }, [isByHand, giver, next, latest, seenKey, latestKey]);
};

const ScaleRevealContext = createContext<ScaleReveal | null>(null);

/** The running scale countdown; only inside its provider. */
export const useScaleReveal = (): ScaleReveal => {
  const value = useContext(ScaleRevealContext);

  if (!value) throw new Error('useScaleReveal needs ScaleRevealProvider');

  return value;
};

/**
 * One reading of the reveal for the board and whichever of the column, sheet
 * or stripe is up. Always mounted (`enabled` says whether a countdown runs),
 * so the layout under it isn't rebuilt when the televote takes over.
 */
export const ScaleRevealProvider = ({
  enabled,
  children,
}: {
  enabled: boolean;
  children: React.ReactNode;
}) => {
  const t = useTranslations('simulation.juryScaleReveal');
  const model = useRevealColumns(enabled);
  const shown = useShownSource(model);
  const { isOver, votingMode, givePoints } = useScoreboardStore(
    useShallow((state) => {
      const stage = state.getCurrentStage();

      return {
        isOver: !!stage?.isOver,
        votingMode: stage?.votingMode,
        givePoints: state.giveJuryScaleRevealPoints,
      };
    }),
  );

  const { giver } = model;
  const turn = giver ? `${giver.voter.code} ${giver.points}` : '';
  const [refusal, setRefusal] = useState<{
    text: string;
    turn: string;
  } | null>(null);

  useEffect(() => {
    if (!refusal) return undefined;

    const id = window.setTimeout(() => setRefusal(null), REFUSAL_MS);

    return () => window.clearTimeout(id);
  }, [refusal]);

  const pick = useCallback(
    (country: Country) => {
      if (!giver) return;

      const isItself = giver.voter.code === country.code;

      if (isItself || giver.alreadyGivenCodes.has(country.code)) {
        const names = { voter: giver.voter.name, country: country.name };

        setRefusal({
          text: t(isItself ? 'cantVoteForItself' : 'alreadyGave', names),
          turn,
        });

        return;
      }

      setRefusal(null);
      useSimViewStore.getState().setBoardTapped();
      givePoints(country.code);
    },
    [giver, turn, givePoints, t],
  );

  const value = useMemo<ScaleReveal>(
    () => ({
      ...model,
      shown,
      isOver,
      isCombined: votingMode === StageVotingMode.COMBINED,
      hasTelevoteNext: votingMode === StageVotingMode.JURY_AND_TELEVOTE,
      refusal: refusal?.turn === turn ? refusal.text : null,
      pick,
    }),
    [model, shown, isOver, votingMode, refusal, turn, pick],
  );

  return (
    <ScaleRevealContext.Provider value={value}>
      {enabled && <ScaleShortcuts />}
      {children}
    </ScaleRevealContext.Provider>
  );
};

/**
 * Random, Finish randomly and Continue for the countdown, once for the whole
 * layout (the regular ones in `SimulationShortcuts` step aside for it).
 */
const ScaleShortcuts = () => {
  const { isAwaitingFinish, isOver } = useScaleReveal();
  const isPresenting = useGeneralStore(
    (state) => state.presentationSettings.isPresenting,
  );
  const { advance, finishRandomly } = useScoreboardStore(
    useShallow((state) => ({
      advance: state.advanceJuryScaleReveal,
      finishRandomly: state.finishJuryScaleRevealRandomly,
    })),
  );
  const canGive = !isOver && !isPresenting && !isAwaitingFinish;

  useShortcut('random', advance, canGive);
  useShortcut('randomNext', advance, canGive);
  useShortcut('randomAll', finishRandomly, canGive);
  useShortcut('continue', advance, isAwaitingFinish && !isPresenting);

  return null;
};
