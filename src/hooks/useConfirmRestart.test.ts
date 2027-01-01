import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { useConfirmation } from './useConfirmation';

import { useSimulationActions } from '@/components/simulation/hooks/useSimulationActions';
import { Country, EventStage, StageVotingMode } from '@/models';
import { useConfirmationStore } from '@/state/confirmationStore';
import { useScoreboardStore } from '@/state/scoreboardStore';

vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

const country = (code: string, points = 0): Country => ({
  code,
  name: code,
  juryPoints: points,
  televotePoints: 0,
  points,
  lastReceivedPoints: null,
});

const stage = (
  id: string,
  countries: Country[],
  isOver = false,
): EventStage => ({
  id,
  name: id,
  order: 0,
  votingMode: StageVotingMode.JURY_AND_TELEVOTE,
  countries,
  isOver,
  isJuryVoting: true,
});

const show = (...eventStages: EventStage[]) =>
  useScoreboardStore.setState({
    eventStages,
    currentStageId: eventStages[eventStages.length - 1]?.id ?? null,
    votingPointsIndex: 0,
    televotingProgress: 0,
    restartCounter: 0,
  });

const restarts = () => useScoreboardStore.getState().restartCounter;

/** Restart as the ⋯ menu, the classic header and R run it. */
const pressRestart = () =>
  renderHook(() => useSimulationActions()).result.current.restart();

const dialog = () => renderHook(() => useConfirmation()).result.current;

describe('Restart', () => {
  beforeEach(() => {
    dialog().closeModal();
    useConfirmationStore.getState().resetAllConfirmations();
  });

  it('asks once points were given, and only a yes starts over', () => {
    show(stage('GF', [country('SE', 12), country('NO')]));

    pressRestart();
    expect(dialog().currentConfirmation?.key).toBe('restart-simulation');
    expect(restarts()).toBe(0);

    dialog().handleCancel();
    expect(restarts()).toBe(0);

    pressRestart();
    dialog().handleConfirm(false);
    expect(restarts()).toBe(1);
  });

  it('asks in a fresh final when its semi-final is over', () => {
    show(stage('SF1', [country('SE')], true), stage('GF', [country('SE')]));

    pressRestart();

    expect(dialog().currentConfirmation).not.toBeNull();
    expect(restarts()).toBe(0);
  });

  it('starts over at once when nothing was given yet', () => {
    show(stage('GF', [country('SE'), country('NO')]));

    pressRestart();

    expect(dialog().currentConfirmation).toBeNull();
    expect(restarts()).toBe(1);
  });

  it('keeps to "don\'t ask again"', () => {
    useConfirmationStore
      .getState()
      .setDontShowAgain('restart-simulation', true);
    show(stage('GF', [country('SE', 12)]));

    pressRestart();

    expect(dialog().currentConfirmation).toBeNull();
    expect(restarts()).toBe(1);
  });
});
