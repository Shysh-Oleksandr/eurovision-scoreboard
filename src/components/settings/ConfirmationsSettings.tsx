import { useTranslations } from 'next-intl';
import React from 'react';

import Button from '../common/Button';

import { RestartIcon } from '@/assets/icons/RestartIcon';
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

export const ConfirmationsSettings: React.FC = () => {
  const t = useTranslations('settings.confirmations');
  const tLabel = useTranslations();
  const { preferences, resetConfirmation, resetAllConfirmations } =
    useConfirmationStore();

  const confirmationKeys = (Object.keys(LABELS) as StoppedKey[]).filter(
    (key) => preferences[key]?.dontShowAgain,
  );

  if (confirmationKeys.length === 0) {
    return (
      <div className="space-y-3">
        <div className="text-white/80 text-center py-3">
          {t('noConfirmationsDisabled')}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        {confirmationKeys.map((key) => (
          <div
            key={key}
            className="flex items-center justify-between gap-3 rounded-xl bg-white/[.06] py-2 pl-3.5 pr-2"
          >
            <span className="text-white font-medium">
              {tLabel(LABELS[key])}
            </span>
            <Button
              size="sm"
              onClick={() => resetConfirmation(key)}
              Icon={<RestartIcon className="size-4" />}
            >
              {t('reset')}
            </Button>
          </div>
        ))}
      </div>

      {confirmationKeys.length > 1 && (
        <div className="pt-3 border-solid border-t border-white/10">
          <Button
            onClick={resetAllConfirmations}
            className="w-full justify-center"
            Icon={<RestartIcon className="size-5" />}
          >
            {t('resetAllConfirmations')}
          </Button>
        </div>
      )}
    </div>
  );
};
