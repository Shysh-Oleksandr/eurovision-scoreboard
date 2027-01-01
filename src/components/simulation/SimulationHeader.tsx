'use client';
import { useTranslations } from 'next-intl';
import React, { useState } from 'react';
import { useStore } from 'zustand';

import dynamic from 'next/dynamic';
import Image from 'next/image';

import { useCountriesStore } from '../../state/countriesStore';
import { useGeneralStore } from '../../state/generalStore';
import { getHostingCountryLogo } from '../../theme/hosting';
import Button from '../common/Button';

import SoundButton from './columnLayout/SoundButton';

import { LogoutIcon } from '@/assets/icons/LogoutIcon';
import { RestartIcon } from '@/assets/icons/RestartIcon';
import { ShareIcon } from '@/assets/icons/ShareIcon';
import { SlidersIcon } from '@/assets/icons/SlidersIcon';
import { UndoIcon } from '@/assets/icons/UndoIcon';
import { getFlagPath } from '@/helpers/getFlagPath';
import { useConfirmation } from '@/hooks/useConfirmation';
import { useConfirmRestart } from '@/hooks/useConfirmRestart';
import { playHaptic } from '@/native/haptics';
import { useShortcut } from '@/shortcuts/registry';
import { useScoreboardStore } from '@/state/scoreboardStore';

const ShareResultsModal = dynamic(() => import('./share/ShareResultsModal'), {
  ssr: false,
});

interface SimulationHeaderProps {
  phaseTitle: string;
}

const SimulationHeaderComponent = ({ phaseTitle }: SimulationHeaderProps) => {
  const t = useTranslations('simulation.header');
  const tConfirm = useTranslations('confirm');
  const showHostingCountryLogo = useGeneralStore(
    (state) => state.settings.showHostingCountryLogo,
  );
  const getHostingCountry = useGeneralStore((state) => state.getHostingCountry);
  const shouldUse2026WhiteHeartFlags = useGeneralStore(
    (state) => state.settings.shouldUse2026WhiteHeartFlags,
  );

  // `getHostingCountry` reads other stores at call time; subscribing to the
  // code keeps the memoized header's logo fresh when the setting changes.
  useGeneralStore((state) => state.settings.hostingCountryCode);
  const setEventSetupModalOpen = useCountriesStore(
    (state) => state.setEventSetupModalOpen,
  );

  const triggerRestartEvent = useScoreboardStore(
    (state) => state.triggerRestartEvent,
  );
  const leaveEvent = useScoreboardStore((state) => state.leaveEvent);

  const viewedStageId = useScoreboardStore((state) => state.viewedStageId);
  const currentStageId = useScoreboardStore((state) => state.currentStageId);
  const { undo } = useScoreboardStore.temporal.getState();
  // Subscribe to the undo availability instead of reading `pastStates` during
  // render: the memoized header no longer re-renders on every award, so a
  // non-reactive read would leave the undo button stale.
  const hasUndoablePast = useStore(
    useScoreboardStore.temporal,
    (state) =>
      state.pastStates.length > 0 &&
      !!state.pastStates[state.pastStates.length - 1].currentStageId,
  );

  const { confirm } = useConfirmation();
  const askToRestart = useConfirmRestart();

  const canUndo =
    hasUndoablePast && (!viewedStageId || viewedStageId === currentStageId);

  const { logo, isExisting } = getHostingCountryLogo(
    getHostingCountry(),
    true,
    shouldUse2026WhiteHeartFlags,
  );

  const [showShareResultsModal, setShowShareResultsModal] = useState(false);
  const [isShareResultsModalLoaded, setIsShareResultsModalLoaded] =
    useState(false);

  const buttonClassName =
    'xs:!p-3 !py-2 !flex-1 justify-center items-center flex xs:!flex-none';

  useShortcut('share', () => setShowShareResultsModal(true));

  return (
    <>
      {(showShareResultsModal || isShareResultsModalLoaded) && (
        <ShareResultsModal
          isOpen={showShareResultsModal}
          onClose={() => setShowShareResultsModal(false)}
          onLoaded={() => setIsShareResultsModalLoaded(true)}
        />
      )}

      <div className="flex flex-col xs:flex-row justify-between xs:gap-1.5 gap-2 xs:items-center mb-1 sm:mb-2 md:mb-3">
        <div className="flex items-center gap-2">
          {showHostingCountryLogo && (
            <Image
              src={logo}
              alt={t('hostingCountryLogo')}
              className={`flex-none rounded-sm ${
                isExisting
                  ? 'w-10 h-10 overflow-visible'
                  : 'w-9 h-7 object-cover mr-1'
              }`}
              width={36}
              height={28}
              onError={(e) => {
                e.currentTarget.src = getFlagPath('ww');
              }}
              unoptimized
            />
          )}
          <h2
            className="sm:text-xl text-lg font-bold text-white"
            style={{ textShadow: '0 0 10px rgba(0, 0, 0, 0.2)' }}
          >
            {phaseTitle}
          </h2>
        </div>

        <div className="flex gap-2 xs:w-auto w-full">
          <SoundButton size="md" />
          <Button
            onClick={() => {
              confirm({
                key: 'cancel-simulation',
                title: tConfirm('endShowTitle'),
                description: tConfirm('endShowText'),
                confirmText: tConfirm('endShow'),
                cancelText: tConfirm('keepGoing'),
                onConfirm: () => {
                  leaveEvent();
                },
              });
            }}
            className={buttonClassName}
            aria-label={t('cancelSimulation')}
            title={t('cancelSimulation')}
            variant="destructive"
          >
            <LogoutIcon className="w-6 h-6" />
          </Button>
          <Button
            onClick={() => {
              undo();
              useScoreboardStore.getState().clearReveal();
              playHaptic({ id: 'undo' });
            }}
            className={buttonClassName}
            aria-label={t('undo')}
            title={t('undo')}
            disabled={!canUndo}
            variant="tertiary"
          >
            <UndoIcon className="w-6 h-6" />
          </Button>
          <Button
            onClick={() => askToRestart(triggerRestartEvent)}
            className={buttonClassName}
            aria-label={t('restart')}
            title={t('restart')}
            variant="tertiary"
          >
            <RestartIcon className="w-6 h-6" />
          </Button>
          <Button
            className={buttonClassName}
            variant="tertiary"
            onClick={() => setShowShareResultsModal(true)}
            Icon={<ShareIcon className="w-6 h-6" />}
            aria-label={t('share')}
            title={t('share')}
          />
          <Button
            variant="primary"
            onClick={() => setEventSetupModalOpen(true)}
            Icon={<SlidersIcon className="w-[24px] h-[24px]" />}
            aria-label={t('setup')}
            title={t('setup')}
            className={`${buttonClassName} xs:!px-6 xs:!py-2`}
          />
        </div>
      </div>
    </>
  );
};

export const SimulationHeader = React.memo(SimulationHeaderComponent);
