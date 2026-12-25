'use client';
import { useTranslations } from 'next-intl';
import { useCallback } from 'react';

import type { EditionStage } from '../editionsData';

/** "Final", "Semi-final" (one semi), "Semi-final 1" / "2". */
export const useStageLabel = () => {
  const t = useTranslations('history.edition.stages');

  return useCallback(
    (stage: EditionStage, stages: EditionStage[]) => {
      if (stage === 'GF') return t('final');
      if (!stages.includes('SF2')) return t('semi');

      return t(stage === 'SF1' ? 'semi1' : 'semi2');
    },
    [t],
  );
};
