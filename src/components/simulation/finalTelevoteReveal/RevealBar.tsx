import React from 'react';

import { RevealBarStyles } from './types';

import { handleFlagError } from '@/helpers/getFlagPath';
import { Country } from '@/models';
import { useSharedFlag } from '@/sharedFlag/SharedFlagScope';
import { useGeneralStore } from '@/state/generalStore';
import { getHostingCountryLogo } from '@/theme/hosting';

type Props = {
  leaderCountry: Country;
  lastCountry: Country;
  barStyles: RevealBarStyles;
  gradientBarRef: React.RefObject<HTMLDivElement | null>;
  fillBarRef: React.RefObject<HTMLDivElement | null>;
  markLineRef: React.RefObject<HTMLDivElement | null>;
  leaderBadgeRef: React.RefObject<HTMLDivElement | null>;
  leaderBadgeGoldOverlayRef: React.RefObject<HTMLDivElement | null>;
  leaderBadgePointsRef: React.RefObject<HTMLSpanElement | null>;
  leaderFlagRef: React.RefObject<HTMLImageElement | null>;
  lastBadgeRef: React.RefObject<HTMLDivElement | null>;
  lastBadgeGoldOverlayRef: React.RefObject<HTMLDivElement | null>;
  lastBadgePointsRef: React.RefObject<HTMLSpanElement | null>;
  lastFlagRef: React.RefObject<HTMLImageElement | null>;
};

const BADGE_CLASSES = {
  leader:
    'bg-countryItem-televoteFinishedPointsBg text-countryItem-televoteFinishedPointsText',
  last: 'bg-countryItem-televoteUnfinishedPointsBg text-countryItem-televoteUnfinishedPointsText',
} as const;

type BadgeProps = {
  side: 'leader' | 'last';
  country: Country;
  surface: React.CSSProperties | undefined;
  goldSurface: React.CSSProperties | undefined;
  badgeRef: React.RefObject<HTMLDivElement | null>;
  goldRef: React.RefObject<HTMLDivElement | null>;
  pointsRef: React.RefObject<HTMLSpanElement | null>;
  flagRef: React.RefObject<HTMLImageElement | null>;
};

/**
 * A country's points beside its heart, on the bar's edge at its level. The
 * animation owns its place, and the number (the store has the final total
 * long before the count gets there).
 */
const RevealBadge = ({
  side,
  country,
  surface,
  goldSurface,
  badgeRef,
  goldRef,
  pointsRef,
  flagRef,
}: BadgeProps) => {
  const shouldUse2026WhiteHeartFlags = useGeneralStore(
    (state) => state.settings.shouldUse2026WhiteHeartFlags,
  );
  // The same flag on both badges (docs/shared-flag.md).
  const hasSharedFlag = useSharedFlag() !== null;
  const { logo, isExisting: isHeart } = getHostingCountryLogo(
    country,
    true,
    shouldUse2026WhiteHeartFlags,
  );

  return (
    <div
      ref={badgeRef}
      className={`dp-reveal-badge ${BADGE_CLASSES[side]}`}
      data-side={side}
      data-flag={hasSharedFlag ? undefined : isHeart ? 'heart' : 'plain'}
      style={surface}
    >
      {/* The winner's colours, faded in once the result is shown. */}
      <div
        ref={goldRef}
        className="dp-reveal-gold bg-countryItem-douzePointsBg text-countryItem-douzePointsText"
        style={goldSurface}
      />
      <span ref={pointsRef} className="relative tabular-nums" />
      <img
        ref={flagRef}
        src={logo}
        onError={(e) => handleFlagError(e.currentTarget, country)}
        alt=""
        hidden={hasSharedFlag}
      />
    </div>
  );
};

/**
 * The bar between the cards: the leader's level in the leader's card colour,
 * the last country's points climbing over it in that card's colour, and a
 * line at the points to beat.
 */
const RevealBar = ({
  leaderCountry,
  lastCountry,
  barStyles,
  gradientBarRef,
  fillBarRef,
  markLineRef,
  leaderBadgeRef,
  leaderBadgeGoldOverlayRef,
  leaderBadgePointsRef,
  leaderFlagRef,
  lastBadgeRef,
  lastBadgeGoldOverlayRef,
  lastBadgePointsRef,
  lastFlagRef,
}: Props) => (
  <div className="dp-reveal-bar">
    <div className="dp-reveal-track">
      <div
        ref={gradientBarRef}
        className="dp-reveal-level"
        style={{ background: barStyles.level }}
      />
      <div
        ref={fillBarRef}
        className="dp-reveal-fill"
        style={{ background: barStyles.fill, color: barStyles.fillEdge }}
      />
      <div ref={markLineRef} className="dp-reveal-mark" />
    </div>

    <RevealBadge
      side="leader"
      country={leaderCountry}
      surface={barStyles.leaderBadge}
      goldSurface={barStyles.gold}
      badgeRef={leaderBadgeRef}
      goldRef={leaderBadgeGoldOverlayRef}
      pointsRef={leaderBadgePointsRef}
      flagRef={leaderFlagRef}
    />
    <RevealBadge
      side="last"
      country={lastCountry}
      surface={barStyles.lastBadge}
      goldSurface={barStyles.gold}
      badgeRef={lastBadgeRef}
      goldRef={lastBadgeGoldOverlayRef}
      pointsRef={lastBadgePointsRef}
      flagRef={lastFlagRef}
    />
  </div>
);

export default RevealBar;
