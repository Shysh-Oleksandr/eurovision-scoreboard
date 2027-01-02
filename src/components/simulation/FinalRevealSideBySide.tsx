'use client';
import { useTranslations } from 'next-intl';
import { CSSProperties, ReactNode, useMemo, useRef, useState } from 'react';

import type { LadderFit } from './finalTelevoteReveal/ladder/useLadderLayout';
import type { SideLayout } from './finalTelevoteReveal/sideBySide/layout';
import SidePanel, { Frame } from './finalTelevoteReveal/sideBySide/SidePanel';
import { useSideAnimation } from './finalTelevoteReveal/sideBySide/useSideAnimation';
import { useSideLayout } from './finalTelevoteReveal/sideBySide/useSideLayout';
import {
  RowState,
  useSideStyles,
} from './finalTelevoteReveal/sideBySide/useSideStyles';
import {
  RevealSnapshot,
  takeRevealSnapshot,
} from './finalTelevoteReveal/snapshot';
import { FinalTelevoteRevealProps } from './finalTelevoteReveal/types';

import { useIsLowPerfDevice } from '@/hooks/useIsLowPerfDevice';
import { useSharedFlag } from '@/sharedFlag/SharedFlagScope';
import { FinalRevealPoints, useGeneralStore } from '@/state/generalStore';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

const NO_FIT: LadderFit = {};

const cornerOf = ({ arrangement, k }: SideLayout, isRounded: boolean) => {
  if (arrangement === 'narrow') return isRounded ? 20 : 4;

  return Math.max(3, (isRounded ? 24 : 4) * k);
};

const Panel = ({
  snapshot,
  points: way,
  fit,
  onRevealComplete,
}: {
  snapshot: RevealSnapshot;
  points: FinalRevealPoints;
  fit: LadderFit;
  onRevealComplete: () => void;
}) => {
  const { places, leader, last, isTelevoteOnly } = snapshot;
  const t = useTranslations('simulation.finalReveal');
  const tSimulation = useTranslations('simulation');
  const contestName = useGeneralStore((s) => s.settings.contestName);
  const contestYear = useGeneralStore((s) => s.settings.contestYear);
  const { uppercaseEntryName, roundedCountryContainer } = useThemeSpecifics();
  const styles = useSideStyles();
  const sharedFlag = useSharedFlag();
  const isStill = useIsLowPerfDevice();

  const rootRef = useRef<HTMLDivElement>(null);
  const totalRef = useRef<HTMLSpanElement>(null);
  const televoteRef = useRef<HTMLSpanElement>(null);
  const hasTeaser = way === 'once';
  const layout = useSideLayout(rootRef, fit, hasTeaser);
  const { phase, isWinner } = useSideAnimation({
    way,
    snapshot,
    isShown: layout !== null,
    totalRef,
    televoteRef,
    onRevealComplete,
  });

  const radius = layout ? cornerOf(layout, roundedCountryContainer) : 0;
  const frame = useMemo<Frame | null>(() => {
    if (!layout) return null;
    const stroke =
      layout.arrangement === 'narrow' ? 4 : Math.max(3, 5.2 * layout.k);

    return {
      width: layout.side,
      height: layout.flag + layout.total,
      radius,
      // Touching the box: a gap would show as a dark line.
      out: stroke / 2 - 0.3,
      stroke,
    };
  }, [layout, radius]);

  const arePointsIn = phase === 'points' || phase === 'verdict';
  const isOver = isWinner !== null;
  let lastState: RowState = 'Unfinished';

  if (phase === 'lit') lastState = 'Active';
  else if (arePointsIn && isWinner !== false) lastState = 'Finished';

  const shared = {
    styles,
    uppercase: uppercaseEntryName,
    winnerLabel: t('ladder.winner'),
    totalLabel: tSimulation('finalStats.total'),
    isLabelShown: !arePointsIn,
    frame,
    hasTelevote: !isTelevoteOnly,
    isStill,
  };

  return (
    <div
      ref={rootRef}
      className="dp-side dp-scoreboard-font"
      data-arrangement={layout?.arrangement}
      data-rounded={roundedCountryContainer || undefined}
      style={
        layout
          ? ({
              height: layout.height,
              '--k': layout.k,
              '--round': `${radius}px`,
              '--side': `${layout.side}px`,
              '--gap': `${layout.gap}px`,
              '--label-h': `${layout.label}px`,
              '--flag-h': `${layout.flag}px`,
              '--total-h': `${layout.total}px`,
              '--row-gap': `${layout.rowGap}px`,
              '--row-h': `${layout.row}px`,
            } as CSSProperties)
          : { height: 320, visibility: 'hidden' }
      }
    >
      <div style={{ height: layout?.top }} />
      {hasTeaser && (
        <p
          className="dp-side-teaser"
          data-shown={phase === 'lit' || undefined}
          style={{ height: layout?.teaser }}
        >
          <span>
            {tSimulation.rich('winnerRevealTeaser', {
              event: `${contestName || 'Eurovision'} ${
                contestYear || ''
              }`.trim(),
              span: (chunks: ReactNode) => <b>{chunks}</b>,
            })}
          </span>
        </p>
      )}
      <div className="dp-side-pair">
        <SidePanel
          {...shared}
          side="leader"
          country={leader}
          song={sharedFlag?.songOf(leader.code)?.song}
          isFlagShared={sharedFlag !== null}
          label={t('currentLeader')}
          total={leader.points}
          televote={leader.televotePoints}
          isTelevoteIn
          state="Finished"
          isWinner={isWinner === false}
          isDimmed={isOver && isWinner === true}
        />
        <SidePanel
          {...shared}
          side="last"
          country={last}
          song={sharedFlag?.songOf(last.code)?.song}
          isFlagShared={sharedFlag !== null}
          label={t.rich('needsPointsToWin', {
            count: Math.max(1, places.winAt - places.startPoints),
            span: (chunks: ReactNode) => <b>{chunks}</b>,
          })}
          total={last.points}
          televote={0}
          isTelevoteIn={arePointsIn}
          totalRef={totalRef}
          televoteRef={televoteRef}
          state={lastState}
          isWinner={isWinner === true}
          isDimmed={isOver && isWinner === false}
        />
      </div>
    </div>
  );
};

/**
 * The final reveal, side by side (GLOSSARY: Reveal style): the leader and
 * the last country next to each other. Its last points count up, as at
 * Junior Eurovision 2026, or come all at once after a pause, as at
 * Eurovision until 2024. See docs/final-televote-reveal.md.
 */
const FinalRevealSideBySide = ({
  lastCountryCode,
  onRevealComplete,
  points = 'count',
  fit = NO_FIT,
}: FinalTelevoteRevealProps & {
  points?: FinalRevealPoints;
  fit?: LadderFit;
}) => {
  const [snapshot] = useState(() => takeRevealSnapshot(lastCountryCode));

  if (!snapshot) return null;

  return (
    <Panel
      snapshot={snapshot}
      points={points}
      fit={fit}
      onRevealComplete={onRevealComplete}
    />
  );
};

export default FinalRevealSideBySide;
