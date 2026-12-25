import { useMemo } from 'react';

import { Country } from '../../../models';
import { buildBackgroundColorLookup } from '../utils/gradientUtils';
import { resolveVotingCountryColors } from '../utils/votingCountryColors';

import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

type useItemStateProps = {
  country: Country;
  votingCountryCode?: string;
  isJuryVoting: boolean;
  showPlaceAnimation: boolean;
  shouldShowAsNonQualified: boolean;
  hasCountryFinishedVoting: boolean;
  isCountryVotingFinished: boolean;
  isVotingOver: boolean;
};

export const useItemState = ({
  country,
  votingCountryCode,
  isJuryVoting,
  showPlaceAnimation,
  shouldShowAsNonQualified,
  hasCountryFinishedVoting,
  isCountryVotingFinished,
  isVotingOver,
}: useItemStateProps) => {
  const revealTelevoteLowestToHighest = useGeneralStore(
    (state) => state.settings.revealTelevoteLowestToHighest,
  );
  const globalAllowMultiple = useGeneralStore(
    (state) => state.settings.allowMultiplePointsToSameEntry,
  );
  const stageAllowMultiple = useScoreboardStore(
    (state) =>
      state.getCurrentStage()?.overrides?.pointsSystem
        ?.allowMultiplePointsToSameEntry,
  );
  const allowMultiplePointsToSameEntry =
    stageAllowMultiple ?? globalAllowMultiple;

  const { roundedCountryContainer } = useThemeSpecifics();
  const overrides = useGeneralStore((s) => s.customTheme?.overrides || null);
  const themeYear = useGeneralStore(
    (s) => s.customTheme?.baseThemeYear ?? s.themeYear,
  );

  const isVotingCountry = country.code === votingCountryCode && isJuryVoting;
  const votingColors = useMemo(
    () =>
      isVotingCountry
        ? resolveVotingCountryColors(
            buildBackgroundColorLookup(overrides, themeYear),
          )
        : null,
    [isVotingCountry, overrides, themeYear],
  );
  const isActive =
    country.code === votingCountryCode &&
    !isJuryVoting &&
    !revealTelevoteLowestToHighest;

  const hasReceivedPoints = country.lastReceivedPoints !== null;

  const isVoted = useMemo(
    () => country.lastReceivedPoints !== null || country.isVotingFinished,
    [country.lastReceivedPoints, country.isVotingFinished],
  );

  const isDisabled = useMemo(() => {
    // Countries that have voted and voting hasn't finished yet are disabled.
    // Exception: when allowMultiplePointsToSameEntry is on during jury voting,
    // already-scored entries must remain clickable so the user can award them again.
    if (isVoted && !hasCountryFinishedVoting) {
      if (
        !(allowMultiplePointsToSameEntry && isJuryVoting && !isVotingCountry)
      ) {
        return true;
      }
    }

    // Current voting country during jury voting is disabled
    if (isVotingCountry) return true;

    // Voting is over
    if (isVotingOver) return true;

    // During televoting
    if (!isJuryVoting) {
      if (revealTelevoteLowestToHighest) {
        // In reveal mode, all unfinished countries are clickable
        return isVoted;
      }

      // In normal televoting mode, all countries are disabled
      return true;
    }

    // During jury voting, all other countries are clickable
    return false;
  }, [
    isVoted,
    hasCountryFinishedVoting,
    isVotingCountry,
    isJuryVoting,
    revealTelevoteLowestToHighest,
    allowMultiplePointsToSameEntry,
    country.code,
    votingCountryCode,
    isVotingOver,
  ]);

  const buttonColors = useMemo(() => {
    if (shouldShowAsNonQualified) {
      return `bg-countryItem-unqualifiedBg text-countryItem-unqualifiedText opacity-70 ${
        showPlaceAnimation ? '!opacity-70' : ''
      }`;
    }

    if (votingColors) return `${votingColors.rowBg} ${votingColors.rowText}`;

    if (isJuryVoting) {
      // A row holding this jury's points takes the "received" colours (the
      // ESC 2016–2019 boards light those rows up; other themes repeat juryBg).
      return `${
        hasReceivedPoints
          ? 'bg-countryItem-juryReceivedBg text-countryItem-juryReceivedText'
          : 'bg-countryItem-juryBg text-countryItem-juryCountryText'
      } ${
        isDisabled
          ? ''
          : roundedCountryContainer
          ? 'cursor-pointer'
          : 'brighten-on-hover cursor-pointer'
      }`;
    }

    if (isActive) {
      return roundedCountryContainer
        ? 'bg-countryItem-televoteActiveBg text-countryItem-televoteActiveText'
        : 'bg-countryItem-televoteActiveBg text-countryItem-televoteActiveText outline outline-2';
    }

    if (isCountryVotingFinished || isVotingOver) {
      return 'bg-countryItem-televoteFinishedBg text-countryItem-televoteFinishedText';
    }

    return `bg-countryItem-televoteUnfinishedBg text-countryItem-televoteUnfinishedText ${
      revealTelevoteLowestToHighest
        ? roundedCountryContainer
          ? 'cursor-pointer'
          : 'brighten-on-hover cursor-pointer'
        : ''
    }`;
  }, [
    shouldShowAsNonQualified,
    votingColors,
    isJuryVoting,
    hasReceivedPoints,
    isActive,
    isCountryVotingFinished,
    isVotingOver,
    showPlaceAnimation,
    isDisabled,
    roundedCountryContainer,
  ]);

  const buttonClassName = useMemo(
    () =>
      `relative outline-countryItem-televoteOutline flex justify-between rounded-[1px] lg:mb-[6px] mb-1 ${
        roundedCountryContainer ? 'lg:h-9' : 'lg:h-10 shadow-md'
      } md:h-9 h-8 w-full ${
        // Rounded (2026) items carry the drop-shadow glow in `filter` (via
        // ROUNDED_GLOW_CLASS, md+ only); `transition-all` would animate that
        // filter every frame on state changes (the board-lag cause), so limit
        // them to color fades or remove completely.
        // Other themes have no filter — keep their original transition.
        roundedCountryContainer ? '' : 'transition-all'
      } !duration-500 ${isActive ? 'rounded-sm' : ''} ${
        showPlaceAnimation ? 'lg:ml-2 xs:ml-1.5 ml-1' : ''
      }
      ${
        votingColors
          ? `cursor-not-allowed ${votingColors.dim ? 'opacity-70' : ''}`
          : ''
      }
      ${buttonColors}
      ${isVotingOver ? 'pointer-events-none' : ''}
      `,
    [
      isActive,
      showPlaceAnimation,
      votingColors,
      buttonColors,
      isVotingOver,
      roundedCountryContainer,
    ],
  );

  return {
    isDisabled,
    buttonClassName,
    isActive,
    isVotingCountry,
    votingColors,
  };
};
