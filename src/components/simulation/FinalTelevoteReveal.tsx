'use client';
import { useTranslations } from 'next-intl';
import { ReactNode } from 'react';

import RevealBar from './finalTelevoteReveal/RevealBar';
import RevealCountryCard from './finalTelevoteReveal/RevealCountryCard';
import { FinalTelevoteRevealProps } from './finalTelevoteReveal/types';
import { useRevealAnimation } from './finalTelevoteReveal/useRevealAnimation';
import { useRevealBarStyles } from './finalTelevoteReveal/useRevealBarStyles';

import { useSharedFlag } from '@/sharedFlag/SharedFlagScope';
import { useGeneralStore } from '@/state/generalStore';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

type Props = FinalTelevoteRevealProps & {
  /**
   * The column layout: the panel keeps a line for "The winner of … is…"
   * above it, so nothing moves when it comes and goes. The classic layout
   * says it in its own header (`BoardHeader`).
   */
  withTeaser?: boolean;
};

/**
 * The final reveal, bar style (GLOSSARY: Reveal style), after ESC 2026: the
 * leader and the last country on two cards in their board rows' colours, and
 * the bar between them that climbs to the leader's level. See
 * docs/final-televote-reveal.md.
 */
const FinalTelevoteReveal = ({ withTeaser = false, ...props }: Props) => {
  const { pointsNeeded } = props;
  const t = useTranslations('simulation.finalReveal');
  const tSimulation = useTranslations('simulation');
  const contestName = useGeneralStore((state) => state.settings.contestName);
  const contestYear = useGeneralStore((state) => state.settings.contestYear);
  const { uppercaseEntryName, roundedCountryContainer } = useThemeSpecifics();
  const styles = useRevealBarStyles();
  const hasSharedFlag = useSharedFlag() !== null;

  const {
    leaderCountry,
    lastCountry,
    receivedLabelPts,
    containerRef,
    gradientBarRef,
    fillBarRef,
    markLineRef,
    leaderCardRef,
    leaderCardFlagRef,
    leaderCardTextRef,
    leaderBadgeRef,
    leaderFlagRef,
    leaderBadgePointsRef,
    leaderBadgeGoldOverlayRef,
    lastCardRef,
    lastCardFlagRef,
    lastCardTextRef,
    lastBadgeRef,
    lastFlagRef,
    lastBadgePointsRef,
    lastBadgeGoldOverlayRef,
    needsCountdownRef,
  } = useRevealAnimation(props);

  if (!leaderCountry || !lastCountry) return null;

  // Only once the outcome is shown: the store already holds the final totals
  // while the fill is still climbing, and nothing may give the winner away.
  const isShown = receivedLabelPts !== null;
  const lastWon = isShown && receivedLabelPts >= pointsNeeded;
  const isRunning = lastCountry.isVotingFinished && !isShown;

  const lastLabel = isShown
    ? t.rich('receivedPointsFromPublic', {
        count: receivedLabelPts,
        span: (chunks: ReactNode) => <strong>{chunks}</strong>,
      })
    : t.rich('needsPointsToWin', {
        count: pointsNeeded,
        span: () => (
          <strong ref={needsCountdownRef} className="tabular-nums">
            {pointsNeeded}
          </strong>
        ),
      });
  let leaderLabel: string | null = t('currentLeader');

  if (isShown) leaderLabel = lastWon ? t('secondPlace') : null;

  return (
    <div className="w-full">
      {withTeaser && (
        <p className="dp-reveal-teaser" data-shown={isRunning || undefined}>
          {tSimulation.rich('winnerRevealTeaser', {
            event: `${contestName || 'Eurovision'} ${contestYear || ''}`.trim(),
            span: (chunks: ReactNode) => (
              <span className="font-semibold">{chunks}</span>
            ),
          })}
        </p>
      )}
      <div
        ref={containerRef}
        className="dp-reveal dp-scoreboard-font"
        data-rounded={roundedCountryContainer || undefined}
        data-words={hasSharedFlag || undefined}
      >
        <RevealCountryCard
          side="leader"
          country={leaderCountry}
          cardRef={leaderCardRef}
          flagRef={leaderCardFlagRef}
          textRef={leaderCardTextRef}
          surface={styles.leaderCard}
          chip={styles.leaderChip}
          uppercase={uppercaseEntryName}
          label={leaderLabel}
          isWinner={isShown && !lastWon}
        />
        <RevealCountryCard
          side="last"
          country={lastCountry}
          cardRef={lastCardRef}
          flagRef={lastCardFlagRef}
          textRef={lastCardTextRef}
          surface={styles.lastCard}
          chip={styles.lastChip}
          uppercase={uppercaseEntryName}
          label={lastLabel}
          isWinner={lastWon}
        />

        <RevealBar
          leaderCountry={leaderCountry}
          lastCountry={lastCountry}
          barStyles={styles}
          gradientBarRef={gradientBarRef}
          fillBarRef={fillBarRef}
          markLineRef={markLineRef}
          leaderBadgeRef={leaderBadgeRef}
          leaderBadgeGoldOverlayRef={leaderBadgeGoldOverlayRef}
          leaderBadgePointsRef={leaderBadgePointsRef}
          leaderFlagRef={leaderFlagRef}
          lastBadgeRef={lastBadgeRef}
          lastBadgeGoldOverlayRef={lastBadgeGoldOverlayRef}
          lastBadgePointsRef={lastBadgePointsRef}
          lastFlagRef={lastFlagRef}
        />
      </div>
    </div>
  );
};

export default FinalTelevoteReveal;
