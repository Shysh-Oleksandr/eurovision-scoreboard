import { useTranslations } from 'next-intl';
import { useCallback } from 'react';

import { useShallow } from 'zustand/shallow';

import { useScoreboardStore } from '../../state/scoreboardStore';
import Button from '../common/Button';

import TelevoteInput from './TelevoteInput';

import { useSimViewStore } from '@/components/simulation/columnLayout/simViewStore';
import { useGeneralStore } from '@/state/generalStore';
import { useBallotChannel } from '@/state/scoreboard/ballotRound';

const VotingButtons = () => {
  const t = useTranslations('simulation');

  const juryPointsReveal = useGeneralStore(
    (state) => state.settings.juryPointsReveal,
  );

  const {
    finishJuryVotingRandomly,
    finishTelevoteVotingRandomly,
    giveRandomJuryPoints,
    givePredefinedJuryPointsGrouped,
  } = useScoreboardStore(
    useShallow((state) => ({
      finishJuryVotingRandomly: state.finishJuryVotingRandomly,
      finishTelevoteVotingRandomly: state.finishTelevoteVotingRandomly,
      giveRandomJuryPoints: state.giveRandomJuryPoints,
      givePredefinedJuryPointsGrouped: state.givePredefinedJuryPointsGrouped,
    })),
  );

  const isBallotRound = useBallotChannel() !== null;

  const setQuickRandom = useSimViewStore((state) => state.setQuickRandom);

  const voteRandomlyJury = useCallback(() => {
    // Space repeats it (`useQuickRandomAction`), as in the column layout.
    setQuickRandom('voter');

    // This layout has no list of lower points: "List first" is Grouped here.
    if (juryPointsReveal !== 'individual') {
      givePredefinedJuryPointsGrouped();
    } else {
      giveRandomJuryPoints();
    }
  }, [
    givePredefinedJuryPointsGrouped,
    giveRandomJuryPoints,
    setQuickRandom,
    juryPointsReveal,
  ]);

  const finishRandomly = useCallback(() => {
    if (isBallotRound) {
      finishJuryVotingRandomly();

      return;
    }

    finishTelevoteVotingRandomly();
  }, [isBallotRound, finishJuryVotingRandomly, finishTelevoteVotingRandomly]);

  return (
    <div className="w-full pt-1 lg:pb-4 pb-3 rounded-md rounded-t-none">
      {isBallotRound ? (
        <div className="lg:px-4 px-3">
          <Button
            variant="primary"
            label={t('voteRandomly')}
            onClick={voteRandomlyJury}
          />
          {/* TODO: maybe move it to CountryInfo on mobile */}
        </div>
      ) : (
        <TelevoteInput />
      )}

      <div className="w-full bg-white/15 h-[1px] lg:my-4 my-3"></div>
      <div className="lg:px-4 px-3">
        <Button
          variant="primary"
          label={t('finishRandomly')}
          onClick={finishRandomly}
          className="w-full"
        />
      </div>
    </div>
  );
};

export default VotingButtons;
