import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderHook } from '@testing-library/react';

import { usePhaseResults } from './usePhaseResults';

import { Country, EventStage, StageVotingMode } from '@/models';
import { useScoreboardStore } from '@/state/scoreboardStore';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('../hooks/useContinueToNextPhase', () => ({
  useContinueToNextPhase: () => ({ handleContinue: vi.fn() }),
}));
vi.mock('@/hooks/useNextEventName', () => ({
  useNextEventName: () => ({ nextPhase: 'Final' }),
}));

const stage = (
  id: string,
  points: number[],
  extra: Partial<EventStage> = {},
): EventStage => ({
  id,
  name: id,
  order: 0,
  votingMode: StageVotingMode.TELEVOTE_ONLY,
  isLastStage: false,
  countries: points.map(
    (value, i): Country => ({
      code: `${id}-${i}`,
      name: `${id}-${i}`,
      juryPoints: 0,
      televotePoints: value,
      points: value,
      lastReceivedPoints: null,
    }),
  ),
  votingCountries: [],
  isOver: true,
  isJuryVoting: false,
  ...extra,
});
const show = (stages: EventStage[], currentStageId: string) =>
  useScoreboardStore.setState({
    eventStages: stages,
    currentStageId,
    viewedStageId: null,
    winnerCountry: null,
    predefinedVotes: {},
  });
const winner = () => renderHook(() => usePhaseResults()).result.current.winner;

describe('the winner in the results panel', () => {
  beforeEach(() => show([], ''));

  it('is the semi-final’s own once it’s over', () => {
    show(
      [stage('SF1', [40, 90, 12]), stage('GF', [0], { isOver: false })],
      'SF1',
    );
    expect(winner()?.code).toBe('SF1-1');
  });

  it('is nobody when nobody got a point', () => {
    show([stage('SF1', [0, 0]), stage('GF', [0], { isOver: false })], 'SF1');
    expect(winner()).toBeNull();
  });

  it('is the show’s after the final, and a stage’s when it’s picked', () => {
    const final = stage('GF', [10, 70], { isLastStage: true });

    show([stage('SF1', [40, 90]), final], 'GF');
    useScoreboardStore.setState({ winnerCountry: final.countries[1] });
    expect(winner()?.code).toBe('GF-1');
    useScoreboardStore.setState({ viewedStageId: 'SF1' });
    expect(winner()?.code).toBe('SF1-1');
  });
});
