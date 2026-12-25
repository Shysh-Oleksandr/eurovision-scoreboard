'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

import Button from '@/components/common/Button';
import { useSafeLaunchStore } from '@/native/safeLaunch';
import { hideSplashWhenPainted } from '@/native/splash';
import { useCountriesStore } from '@/state/countriesStore';
import { useScoreboardStore } from '@/state/scoreboardStore';

/**
 * In the board's place on a safe relaunch (`src/native/safeLaunch.ts`): the
 * last show closed while its board was starting, so this launch asks before
 * mounting it. Starting another stage from the setup counts as a yes.
 */
const SafeLaunchNotice = () => {
  const t = useTranslations('simulation.safeLaunch');
  const continueShow = useSafeLaunchStore((state) => state.continueShow);
  const setEventSetupModalOpen = useCountriesStore(
    (state) => state.setEventSetupModalOpen,
  );
  const currentStageId = useScoreboardStore((state) => state.currentStageId);
  const firstStageId = useRef(currentStageId);

  // This is the first screen of the launch.
  useEffect(() => {
    void hideSplashWhenPainted();
  }, []);

  useEffect(() => {
    if (currentStageId !== firstStageId.current) continueShow();
  }, [currentStageId, continueShow]);

  return (
    <div className="flex flex-1 h-full items-center justify-center px-4">
      <section
        aria-labelledby="safe-launch-title"
        className="w-full max-w-[420px] rounded-2xl border border-white/10 bg-[var(--p-900)] p-5 sm:p-6"
      >
        <h2
          id="safe-launch-title"
          className="text-[17.5px] sm:text-[20px] font-extrabold text-white text-balance"
        >
          {t('title')}
        </h2>
        <p className="mt-2 text-[13px] font-semibold text-white/80 text-balance">
          {t('body')}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button
            variant="cta"
            size="md"
            className="!h-[38px]"
            label={t('continue')}
            onClick={continueShow}
          />
          <Button
            variant="surface"
            size="md"
            className="!h-[38px]"
            label={t('openSetup')}
            onClick={() => setEventSetupModalOpen(true)}
          />
        </div>
      </section>
    </div>
  );
};

export default SafeLaunchNotice;
