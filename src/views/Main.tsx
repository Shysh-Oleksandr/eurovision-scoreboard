'use client';

import { useDeferredValue } from 'react';

import dynamic from 'next/dynamic';

import EventSetupModal from '../components/setup/EventSetupModal';
import { PageWrapper } from '../components/simulation/PageWrapper';
import SafeLaunchNotice from '../components/simulation/SafeLaunchNotice';

import { SlidersIcon } from '@/assets/icons/SlidersIcon';
import Button from '@/components/common/Button';
import SnowfallAnimation from '@/components/effects/snow/SnowfallAnimation';
import WinterSeasonToast from '@/components/effects/snow/WinterSeasonToast';
import GraphicsEditorHost from '@/graphics/components/GraphicsEditorHost';
import HistoryHost from '@/history/components/HistoryHost';
import { importSimulation } from '@/hooks/simulationChunkImports';
import { useSimulationChunksPreload } from '@/hooks/useSimulationChunksPreload';
import { useSafeLaunchStore } from '@/native/safeLaunch';
import KeyboardShortcuts from '@/shortcuts/KeyboardShortcuts';
import { useCountriesStore } from '@/state/countriesStore';
import { useScoreboardStore } from '@/state/scoreboardStore';

const Simulation = dynamic(importSimulation, { ssr: false });

const Main = () => {
  // Subscribe to the boolean only: Main re-rendering per store update would
  // drag the whole EventSetupModal hook tree along on every award.
  const hasStages = useScoreboardStore((state) => state.eventStages.length > 0);
  // Mount the simulation in a deferred (time-sliceable) render pass so the
  // setup modal's unmount and the board's first mount don't land in a single
  // long main-thread task on stage start.
  const deferredHasStages = useDeferredValue(hasStages);

  const eventSetupModalOpen = useCountriesStore(
    (state) => state.eventSetupModalOpen,
  );
  const setEventSetupModalOpen = useCountriesStore(
    (state) => state.setEventSetupModalOpen,
  );

  // A relaunch after the board's start ended the last page (iOS): ask first.
  const boardHeld = useSafeLaunchStore((state) => state.mode === 'held');

  useSimulationChunksPreload();

  return (
    <PageWrapper>
      <KeyboardShortcuts />
      <EventSetupModal />
      <GraphicsEditorHost />
      <HistoryHost />
      <SnowfallAnimation showRunning={hasStages && !eventSetupModalOpen} />
      <WinterSeasonToast />

      {deferredHasStages ? (
        boardHeld ? (
          <SafeLaunchNotice />
        ) : (
          <Simulation />
        )
      ) : (
        !hasStages &&
        !eventSetupModalOpen && (
          <div className="flex justify-center flex-1 items-center h-full">
            <Button
              variant="cta"
              size="xl"
              onClick={() => setEventSetupModalOpen(true)}
              Icon={<SlidersIcon className="size-6" />}
              aria-label="Setup"
              title="Setup"
              label="Open Setup"
            />
          </div>
        )
      )}
    </PageWrapper>
  );
};

export default Main;
