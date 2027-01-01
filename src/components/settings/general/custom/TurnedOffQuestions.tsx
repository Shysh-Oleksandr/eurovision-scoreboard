import { useTranslations } from 'next-intl';
import React from 'react';

import { SettingsRow } from '../rows/SettingsRow';

import Button from '@/components/common/Button';
import { useConfirmationStore } from '@/state/confirmationStore';

/**
 * The questions with "Don't ask again" (`canStopAsking`), by their key.
 * Deleting for good always asks, so an old tick for it isn't listed.
 */
const LABELS = {
  'reset-contest': 'settings.confirmations.resetContest',
  'manual-televote-warning': 'settings.confirmations.manualTelevoteWarning',
  'change-contest-year': 'settings.confirmations.changeContestYear',
  'grand-final-only-change': 'settings.confirmations.grandFinalOnlyChange',
  'cancel-simulation': 'settings.confirmations.cancelSimulation',
  'restart-simulation': 'settings.confirmations.restartSimulation',
  logout: 'settings.confirmations.logout',
  'replay-real-show': 'realShow.menuItem',
  'close-post-setup': 'setup.eventStageModal.confirmCloseTitle',
  'close-entry-songs': 'setup.entrySongs.confirmCloseTitle',
  'close-voting-predefinition': 'setup.votingPredefinition.confirmCloseTitle',
  'combined-drop-halves': 'setup.votingPredefinition.dropHalvesTitle',
  'combined-set-by-hand': 'setup.votingPredefinition.setByHandTitle',
} as const;

type StoppedKey = keyof typeof LABELS;

/** The questions the fan told the app to stop asking, to bring them back. */
export const TurnedOffQuestions: React.FC = () => {
  const t = useTranslations();
  const { preferences, resetConfirmation, resetAllConfirmations } =
    useConfirmationStore();

  const keys = (Object.keys(LABELS) as StoppedKey[]).filter(
    (key) => preferences[key]?.dontShowAgain,
  );

  if (keys.length === 0) {
    return <p className="dp-set-note">{t('settings.list.questionsNone')}</p>;
  }

  return (
    <>
      {keys.map((key) => (
        <SettingsRow key={key} label={t(LABELS[key])} keepBeside>
          <Button size="sm" onClick={() => resetConfirmation(key)}>
            {t('settings.list.askAgain')}
          </Button>
        </SettingsRow>
      ))}
      {keys.length > 1 && (
        <button
          type="button"
          onClick={resetAllConfirmations}
          className="dp-set-fold dp-lib-link"
        >
          {t('settings.list.askAllAgain')}
        </button>
      )}
    </>
  );
};
