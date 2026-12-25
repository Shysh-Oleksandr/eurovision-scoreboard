import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { startEventFromSetup } from './startEventFromSetup';

import {
  getSetupStageVoters,
  votersToKeepInSetup,
} from '@/components/setup/post-setup/defaultStageVoters';
import { EventStage, StageVotingMode } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { ensureScoreboardEngine } from '@/state/scoreboard/engineLoader';
import { useScoreboardStore } from '@/state/scoreboardStore';

vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));
vi.mock('@/theme/playThemeSound', async (importOriginal) => {
  const actual = await importOriginal<object>();
  const noop = vi.fn();

  return Object.fromEntries(Object.keys(actual).map((key) => [key, noop]));
});

/*
 * The stage setup keeps no voters in the setup while they're the defaults
 * (`votersToKeepInSetup`), and Start rebuilds the show from the setup: the
 * first stage must still get the voters its stage setup committed, or every
 * voter is skipped and nobody gets a point.
 */

const SF1 = ['SE', 'NO', 'FI', 'DK', 'IS', 'EE'];

const configuredStage = (
  voters?: { code: string; name: string }[],
): EventStage => ({
  id: 'SF1',
  name: 'Semi-final 1',
  order: 0,
  votingMode: StageVotingMode.JURY_AND_TELEVOTE,
  countries: [],
  isOver: false,
  isJuryVoting: true,
  // The running order the stage setup just saved.
  runningOrder: ['EE', 'IS', 'DK', 'FI', 'NO', 'SE'],
  ...(voters ? { votingCountries: voters } : {}),
});

const setStageSetup = (stage: EventStage) =>
  useCountriesStore.setState({
    configuredEventStages: [stage],
    eventAssignments: Object.fromEntries(SF1.map((code) => [code, 'SF1'])),
  });

describe('startEventFromSetup', () => {
  beforeAll(async () => {
    useGeneralStore.setState((s) => ({
      settings: { ...s.settings, enablePredefinedVotes: false },
    }));
    await ensureScoreboardEngine();
  });

  beforeEach(() => {
    useScoreboardStore.setState({ eventStages: [], predefinedVotes: {} });
  });

  it('gives the first stage its default voters when the setup keeps none', async () => {
    setStageSetup(configuredStage());

    await startEventFromSetup();

    const board = useScoreboardStore.getState();
    const [stage] = board.eventStages;

    // In the running order, as the stage setup showed them.
    expect(stage.votingCountries?.map((v) => v.code)).toEqual([
      'EE',
      'IS',
      'DK',
      'FI',
      'NO',
      'SE',
    ]);
    expect(Object.keys(board.predefinedVotes.SF1?.jury ?? {})).toHaveLength(6);
    expect(Object.keys(board.predefinedVotes.SF1?.televote ?? {})).toHaveLength(
      6,
    );
  });

  it('keeps a list the user made', async () => {
    setStageSetup(
      configuredStage(['SE', 'NO', 'FI'].map((code) => ({ code, name: code }))),
    );

    await startEventFromSetup();

    expect(
      useScoreboardStore
        .getState()
        .eventStages[0].votingCountries?.map((v) => v.code),
    ).toEqual(['SE', 'NO', 'FI']);
  });

  it('“the defaults” the stage setup forgets are the ones Start gives back', () => {
    setStageSetup(configuredStage());

    // The stage setup opened before the running order was changed: its
    // entries in the old order.
    const opened = {
      ...configuredStage(),
      runningOrder: undefined,
      countries: SF1.map((code) => ({
        code,
        name: code,
        juryPoints: 0,
        televotePoints: 0,
        points: 0,
        lastReceivedPoints: null,
      })),
    };
    const newOrder = configuredStage().runningOrder;
    const startList = getSetupStageVoters({
      ...opened,
      runningOrder: newOrder,
    });

    // Voters left as they opened (the old order) aren't the defaults any
    // more: kept, so the show gets them as shown.
    expect(
      votersToKeepInSetup(
        { ...opened, runningOrder: newOrder },
        getSetupStageVoters(opened),
      )?.map((v) => v.code),
    ).toEqual(SF1);
    // Voters in the new order are: forgotten, and Start makes the same list.
    expect(
      votersToKeepInSetup({ ...opened, runningOrder: newOrder }, startList),
    ).toBeUndefined();
    expect(startList.map((v) => v.code)).toEqual(newOrder);
  });
});
