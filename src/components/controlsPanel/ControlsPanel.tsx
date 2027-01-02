import { useTranslations } from 'next-intl';
import React, { type JSX } from 'react';

import { useShallow } from 'zustand/shallow';

import { StageVotingMode } from '../../models';
import { useScoreboardStore } from '../../state/scoreboardStore';

import CountryInfo from './CountryInfo';
import VotingButtons from './VotingButtons';
import VotingPointsInfo from './VotingPointsInfo';

import {
  useBallotChannel,
  useVoterIndex,
} from '@/state/scoreboard/ballotRound';
import { useQualifiedCountriesPanelGlowStyle } from '@/theme/useQualifiedCountriesPanelGlowStyle';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

const ControlsPanel = (): JSX.Element | null => {
  const t = useTranslations('simulation');

  const channel = useBallotChannel();
  const voterIndex = useVoterIndex();
  // Subscribe to the exact stage fields this panel renders from, so the
  // memoized panel re-renders at phase transitions but not on every award.
  const { isOver: isVotingOver, votingMode } = useScoreboardStore(
    useShallow((state) => {
      const stage = state.getCurrentStage();

      return {
        isOver: stage?.isOver,
        votingMode: stage?.votingMode,
      };
    }),
  );
  const {
    isJuryPointsPanelRounded,
    juryActivePointsUnderline,
    roundedCountryContainer,
  } = useThemeSpecifics();
  const roundedPanelGlowStyle = useQualifiedCountriesPanelGlowStyle(
    roundedCountryContainer,
  );

  if (isVotingOver) {
    return null;
  }

  let votingTitle = t('televote');

  if (votingMode === StageVotingMode.COMBINED) {
    votingTitle = t('voting');
  } else if (channel === 'jury') {
    votingTitle = t('juryVoting');
  }

  return (
    <div className="w-full">
      <div className="md:pb-2 pb-1 md:h-12 md:flex items-center hidden">
        <h3
          className="lg:text-2xl text-xl text-white"
          style={{ textShadow: '0 0 10px rgba(0, 0, 0, 0.2)' }}
        >
          {votingTitle}
        </h3>
      </div>
      <div
        className={`bg-gradient-to-tr from-[30%] from-primary-950 to-primary-900 ${
          roundedCountryContainer
            ? 'qualified-countries-panel--rounded'
            : 'rounded-[10px]'
        } relative`}
        style={roundedPanelGlowStyle}
      >
        {channel && <CountryInfo votingCountryIndex={voterIndex} />}
        <VotingButtons />
      </div>
      {channel && (
        <VotingPointsInfo
          juryActivePointsUnderline={juryActivePointsUnderline}
          isRounded={isJuryPointsPanelRounded}
        />
      )}
    </div>
  );
};

export default React.memo(ControlsPanel);
