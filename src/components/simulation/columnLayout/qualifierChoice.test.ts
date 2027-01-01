import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';

import { getQualifierChoice, switchQualifierChoice } from './qualifierChoice';
import { fitSlot } from './useColumnFit';

import { Country, EventStage, StageVotingMode } from '@/models';
import { useGeneralStore } from '@/state/generalStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import { useScoreboardStore } from '@/state/scoreboardStore';

/* When "Just pick the 10 qualifiers" and "Give points instead" are offered
 * (docs/simulation-column-layout.md §7), on the real store. */

vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));
vi.mock('@/theme/playThemeSound', async (importOriginal) => {
  const actual = await importOriginal<object>();

  return Object.fromEntries(Object.keys(actual).map((key) => [key, vi.fn()]));
});

const ENTRIES = Array.from({ length: 14 }, (_, i) => `E${i}`);
const TEN = [{ targetStageId: 'GF', amount: 10, minRank: 1, maxRank: 10 }];

const semi = (changes: Partial<EventStage> = {}): EventStage => ({
  id: 'SF1',
  name: 'Semi-Final 1',
  order: 0,
  votingMode: StageVotingMode.JURY_AND_TELEVOTE,
  isLastStage: false,
  isOver: false,
  isJuryVoting: true,
  qualifiesTo: TEN,
  countries: ENTRIES.map(
    (code): Country => ({
      code,
      name: code,
      juryPoints: 0,
      televotePoints: 0,
      points: 0,
      lastReceivedPoints: null,
    }),
  ),
  votingCountries: ENTRIES.map((code) => ({ code, name: code })),
  ...changes,
});

const board = () => useScoreboardStore.getState();
const choice = () => getQualifierChoice(board(), useGeneralStore.getState());
const setPicking = (isPickQualifiersMode: boolean) =>
  useGeneralStore.getState().setSettings({ isPickQualifiersMode });

const show = (stage: EventStage) => {
  useScoreboardStore.setState({
    eventStages: [stage],
    currentStageId: stage.id,
    viewedStageId: null,
    votingCountryIndex:
      stage.votingMode === StageVotingMode.TELEVOTE_ONLY
        ? stage.countries.length - 1
        : 0,
    votingPointsIndex: 0,
    televotingProgress: 0,
    qualificationOrder: {},
    isReplayingSavedVotes: false,
    realShow: null,
    splitScreenQualifierModalOpen: false,
  });
  board().predefineVotesForStage(stage);
  useScoreboardStore.temporal.getState().clear();
};

beforeAll(async () => {
  await ensureScoreboardEngine();
});

beforeEach(() => {
  setPicking(false);
  show(semi());
});

afterEach(() => {
  useGeneralStore.getState().setSettings({ enablePredefinedVotes: false });
});

it('offers the other way, both ways, and the setting follows', () => {
  expect(choice()).toBe('pick');
  switchQualifierChoice('pick');
  expect(useGeneralStore.getState().settings.isPickQualifiersMode).toBe(true);
  expect(choice()).toBe('give');
  switchQualifierChoice('give');
  expect(useGeneralStore.getState().settings.isPickQualifiersMode).toBe(false);
  expect(choice()).toBe('pick');
});

it('offers it in a televote-only semi-final, which starts at its last country', () => {
  show(
    semi({ votingMode: StageVotingMode.TELEVOTE_ONLY, isJuryVoting: false }),
  );
  expect(choice()).toBe('pick');
});

it('goes with the first point and comes back with Undo', () => {
  board().giveJuryPoints('E1');
  expect(
    board()
      .getCurrentStage()!
      .countries.some((c) => c.points > 0),
  ).toBe(true);
  expect(choice()).toBeNull();
  useScoreboardStore.temporal.getState().undo();
  expect(choice()).toBe('pick');
});

it('goes with the first qualifier and comes back with Undo', () => {
  setPicking(true);
  board().pickQualifier('E1');
  expect(choice()).toBeNull();
  useScoreboardStore.temporal.getState().undo();
  expect(choice()).toBe('give');
});

it('closes an open split screen on the way back to points', () => {
  setPicking(true);
  useScoreboardStore.setState({ splitScreenQualifierModalOpen: true });
  switchQualifierChoice('give');
  expect(board().splitScreenQualifierModalOpen).toBe(false);
});

it.each([
  ['a final', semi({ qualifiesTo: [] })],
  [
    'a stage that sends everyone on',
    semi({ qualifiesTo: [{ ...TEN[0], amount: 14, maxRank: 14 }] }),
  ],
  [
    'a stage with its own choice',
    semi({ overrides: { pickQualifiers: false } }),
  ],
  [
    'votes set by hand for the stage',
    semi({ overrides: { enablePredefinedVotes: true } }),
  ],
])('never in %s', (_, stage) => {
  show(stage);
  expect(choice()).toBeNull();
});

it('keeps votes set by hand, but lets a picked stage go back to points', () => {
  useGeneralStore.getState().setSettings({ enablePredefinedVotes: true });
  expect(choice()).toBeNull();
  setPicking(true);
  expect(choice()).toBe('give');
});

it('never in a real show', () => {
  useScoreboardStore.setState({
    realShow: { year: 2026 },
    isReplayingSavedVotes: true,
  });
  expect(choice()).toBeNull();
  setPicking(true);
  expect(choice()).toBeNull();
});

it('lets a saved contest’s replay show its points, never hide them', () => {
  useScoreboardStore.setState({ isReplayingSavedVotes: true });
  expect(choice()).toBeNull();
  setPicking(true);
  expect(choice()).toBe('give');
});

it('stays away from a replay whose votes only rank the entries', () => {
  setPicking(true);
  useScoreboardStore.setState({
    isReplayingSavedVotes: true,
    predefinedVotes: {
      SF1: {
        jury: {
          E0: [{ countryCode: 'E1', points: 14, pointsId: 13 }],
        },
        televote: {},
        combined: {},
      } as never,
    },
  });
  expect(choice()).toBeNull();
});

it('fits the button, and its empty place, into the screen', () => {
  const button = { base: 570, slot: 'button' as const, slotHeight: 60 };
  const held = { base: 570, slot: 'held' as const, slotHeight: 0 };

  // Room for everything.
  expect(fitSlot(button, 800)).toEqual({
    need: 630,
    vars: { '--sim-give': '0px' },
  });
  expect(fitSlot(held, 800).need).toBe(630);
  // A short screen: the window gives, the empty place shrinks.
  expect(fitSlot(button, 600)).toEqual({
    need: 600,
    vars: { '--sim-give': '30px' },
  });
  expect(fitSlot(held, 600).need).toBe(600);
  // No room at all: no taller than without the button.
  expect(fitSlot(button, 400).need).toBe(570);
  expect(fitSlot(held, 400)).toEqual({
    need: 570,
    vars: { '--sim-hold': '0px' },
  });
});
