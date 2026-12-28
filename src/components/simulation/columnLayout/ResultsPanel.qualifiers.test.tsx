import { NextIntlClientProvider } from 'next-intl';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import messages from '../../../../messages/en.json';

import ResultsPanel from './ResultsPanel';

import { setBoardScreen } from '@/boardScreens/store';
import { Country, EventStage, StageVotingMode } from '@/models';
import {
  closeQualifiersScreen,
  useQualifiersScreenStore,
} from '@/qualifiersScreen/store';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import { useScoreboardStore } from '@/state/scoreboardStore';

/* One button between the qualifiers and the board (docs/qualifiers-screen.md
 * §3). */

vi.mock('@/hooks/useHasFinePointer', () => ({
  useHasFinePointer: () => false,
}));
vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));
vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useQueryClient: () => ({}),
}));
vi.mock('@/components/seasons/useMakeItASeason', () => ({
  useMakeItASeason: () => ({ canMake: false }),
}));
vi.mock('@/components/seasons/useNationalFinalEnd', () => ({
  useNationalFinalEnd: () => null,
}));

const stage = (id: string, isOver: boolean): EventStage => ({
  id,
  name: id === 'GF' ? 'Grand Final' : 'Semi-Final 1',
  order: id === 'GF' ? 1 : 0,
  votingMode: StageVotingMode.TELEVOTE_ONLY,
  isLastStage: id === 'GF',
  countries: ['NO', 'SE', 'FI'].map(
    (code, i): Country => ({
      code,
      name: code,
      juryPoints: 0,
      televotePoints: 30 - i,
      points: 30 - i,
      lastReceivedPoints: null,
      ...(id !== 'GF' && i < 2 && { qualifiedFromStageIds: [id] }),
    }),
  ),
  votingCountries: [],
  runningOrder: ['FI', 'SE', 'NO'],
  isOver,
  isJuryVoting: false,
  qualifiesTo: id === 'GF' ? undefined : [{ targetStageId: 'GF', amount: 2 }],
});

const show = (variant: 'column' | 'sheet' | 'stripe') =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <ResultsPanel variant={variant} onShare={() => {}} />
    </NextIntlClientProvider>,
  );

const button = (name: string) => screen.queryByRole('button', { name });

beforeAll(async () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}

      unobserve() {}

      disconnect() {}
    },
  );
  await ensureScoreboardEngine();
});

beforeEach(() => {
  setBoardScreen(true);
  useScoreboardStore.setState({
    eventStages: [stage('SF1', true), stage('GF', false)],
    currentStageId: 'SF1',
    viewedStageId: null,
    winnerCountry: null,
  });
});

afterEach(() => {
  cleanup();
  closeQualifiersScreen();
  setBoardScreen(false);
});

describe('the qualifiers button', () => {
  it.each(['column', 'sheet', 'stripe'] as const)(
    'goes both ways: %s',
    (variant) => {
      show(variant);
      expect(button('View scoreboard')).toBeNull();

      act(() => {
        fireEvent.click(button('Qualifiers')!);
      });
      expect(useQualifiersScreenStore.getState().open?.groups).toEqual([
        { stageName: null, codes: ['SE', 'NO'] },
      ]);
      expect(button('Qualifiers')).toBeNull();

      act(() => {
        fireEvent.click(button('View scoreboard')!);
      });
      expect(useQualifiersScreenStore.getState().open).toBeNull();
      expect(button('Qualifiers')).not.toBeNull();
    },
  );

  it('isn’t there after the final, nor without a board for the screen', () => {
    act(() => {
      useScoreboardStore.setState({
        eventStages: [stage('SF1', true), stage('GF', true)],
        currentStageId: 'GF',
      });
    });
    show('column');
    expect(button('Qualifiers')).toBeNull();
    cleanup();

    act(() => {
      useScoreboardStore.setState({ currentStageId: 'SF1' });
      setBoardScreen(false);
    });
    show('column');
    expect(button('Qualifiers')).toBeNull();
  });
});
