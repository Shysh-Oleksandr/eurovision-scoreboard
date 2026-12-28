'use client';
import { Play } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import dynamic from 'next/dynamic';

import { preloadVoter } from './colors';
import type { VoteIntroPreviewProps } from './VoteIntroPreview';

import Button from '@/components/common/Button';
import type { VotingCountry } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';

const VoteIntroPreview = dynamic(() => import('./VoteIntroPreview'), {
  ssr: false,
});

/** The flag's colours get this long; then the theme's do. */
const FLAG_WAIT_MS = 500;

/** Whose turn it is in a running jury vote, else the host country. */
const pickVoter = (): VotingCountry | undefined => {
  const { getVotingCountry, getAllCountries } = useCountriesStore.getState();
  const stage = useScoreboardStore.getState().getCurrentStage();

  if (stage?.isJuryVoting && !stage.isOver) {
    const voter = getVotingCountry();

    if (voter) return voter;
  }

  const all = getAllCountries();
  const { hostingCountryCode } = useGeneralStore.getState().settings;

  return all.find((country) => country.code === hostingCountryCode) ?? all[0];
};

type PreviewButtonProps = Omit<VoteIntroPreviewProps, 'voter' | 'onClose'>;

/** Plays the intro before a vote once, with a real voter. */
export const PreviewButton: React.FC<PreviewButtonProps> = (props) => {
  const t = useTranslations('common');
  const [voter, setVoter] = useState<VotingCountry | null>(null);

  const play = async () => {
    const next = pickVoter();

    if (!next) return;

    await Promise.race([
      preloadVoter(next),
      new Promise((resolve) => {
        setTimeout(resolve, FLAG_WAIT_MS);
      }),
    ]);
    setVoter(next);
  };

  return (
    <>
      <Button
        variant="surface"
        size="md"
        className="shrink-0"
        Icon={<Play size={15} fill="currentColor" />}
        onClick={() => void play()}
      >
        {t('preview')}
      </Button>
      {voter && (
        <VoteIntroPreview
          {...props}
          voter={voter}
          onClose={() => setVoter(null)}
        />
      )}
    </>
  );
};
