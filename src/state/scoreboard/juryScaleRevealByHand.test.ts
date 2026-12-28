import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { ensureScoreboardEngine } from './engineLoader';
import {
  getAlreadyGivenCodes,
  getJuryMatrix,
  getRevealGiver,
  resolveJuryScaleRevealCursor,
} from './juryScaleReveal';
import { resolveStagePointsSystem } from './stageOverrides';

import {
  Country,
  EventStage,
  PointsItem,
  StageVotingMode,
  VotingCountry,
} from '@/models';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';

/*
 * Points given by hand in the scale countdown (docs/jury-scale-reveal.md
 * "By hand"), on the real store. Whatever is given by hand and whatever is
 * left to Random, the board must equal the saved ballots.
 */

vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));
vi.mock('@/theme/playThemeSound', async (importOriginal) => {
  const actual = await importOriginal<object>();

  return Object.fromEntries(Object.keys(actual).map((key) => [key, vi.fn()]));
});

const ENTRIES = Array.from({ length: 14 }, (_, i) => `E${i}`);
const VOTERS = ['E0', 'E1', 'E2'];
const ESC_VALUES = [12, 10, 8, 7, 6, 5, 4, 3, 2, 1];

const system = (values: number[], douzeCount = 1): PointsItem[] =>
  values.map((value, id) => ({ value, id, showDouzePoints: id < douzeCount }));

const stage = (votingMode: StageVotingMode): EventStage => ({
  id: 'GF',
  name: 'Final',
  order: 0,
  votingMode,
  isLastStage: true,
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
  votingCountries: VOTERS.map(
    (code) => ({ code, name: code, flag: '' } as VotingCountry),
  ),
  runningOrder: ENTRIES,
  isOver: false,
  isJuryVoting: true,
});

const board = () => useScoreboardStore.getState();
const current = () => board().getCurrentStage()!;
const matrix = () => getJuryMatrix(current(), board().predefinedVotes)!;
const cursor = () =>
  resolveJuryScaleRevealCursor(board().juryScaleReveal, current());
const pointsSystem = () =>
  resolveStagePointsSystem(current(), useGeneralStore.getState()).pointsSystem;
const giver = () =>
  getRevealGiver({
    cursor: cursor(),
    matrix: matrix(),
    voters: current().votingCountries!,
    pointsSystem: pointsSystem(),
    votingCountryIndex: board().votingCountryIndex,
  });
const totals = () =>
  Object.fromEntries(current().countries.map((c) => [c.code, c.juryPoints]));
const ballotTotals = () => {
  const sums = Object.fromEntries(ENTRIES.map((code) => [code, 0]));

  Object.values(matrix())
    .flat()
    .forEach((vote) => {
      sums[vote.countryCode] += vote.points;
    });

  return sums;
};
const give = (code: string) => board().giveJuryScaleRevealPoints(code);
const allowsMultiple = () =>
  useGeneralStore.getState().settings.allowMultiplePointsToSameEntry &&
  current().votingMode !== StageVotingMode.COMBINED;

/** Gives the next points to the last entry this jury may give them to. */
const giveNext = () => {
  const turn = giver()!;
  const blocked = getAlreadyGivenCodes(matrix(), turn, allowsMultiple());
  const code = [...ENTRIES]
    .reverse()
    .find((c) => c !== turn.voter.code && !blocked.has(c))!;

  give(code);

  return { ...turn, code };
};

const expectWholeBallots = () => {
  expect(totals()).toEqual(ballotTotals());
  VOTERS.forEach((voter) => {
    const ballot = matrix()[voter];

    expect(ballot.map((vote) => vote.pointsId).sort()).toEqual(
      pointsSystem()
        .map((item) => item.id)
        .sort(),
    );
    expect(ballot.map((vote) => vote.countryCode)).not.toContain(voter);
    if (!allowsMultiple()) {
      expect(new Set(ballot.map((vote) => vote.countryCode)).size).toBe(
        ballot.length,
      );
    }
  });
};

const start = async (
  votingMode = StageVotingMode.JURY_ONLY,
  points = system(ESC_VALUES),
  allowMultiplePointsToSameEntry = false,
) => {
  useGeneralStore.setState({ pointsSystem: points });
  useGeneralStore.getState().setSettings({
    enableJuryScaleReveal: true,
    enablePredefinedVotes: false,
    isPickQualifiersMode: false,
    keepJuryScaleRevealAwards: false,
    allowMultiplePointsToSameEntry,
  });
  board().setEventStages([stage(votingMode)]);
  await board().startEvent();
  useScoreboardStore.temporal.getState().clear();
  vi.useFakeTimers();
};

beforeAll(async () => {
  await ensureScoreboardEngine();
});

beforeEach(() => {
  board().resetJuryScaleReveal();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('points given by hand in the scale countdown', () => {
  it('go from one jury after another, then to the next points', async () => {
    await start();

    const turns = Array.from({ length: 4 }, giveNext);

    expect(turns.map((t) => [t.voter.code, t.pointsItem.value])).toEqual([
      ['E0', 1],
      ['E1', 1],
      ['E2', 1],
      ['E0', 2],
    ]);
    expect(matrix().E0.find((v) => v.points === 1)?.countryCode).toBe('E13');
    expect(cursor()).toMatchObject({ phase: 'scale', stepIndex: 1, given: 1 });
  });

  it.each([
    ['jury only', StageVotingMode.JURY_ONLY, system(ESC_VALUES), false],
    ['combined', StageVotingMode.COMBINED, system(ESC_VALUES), false],
    [
      'combined, setting on',
      StageVotingMode.COMBINED,
      system(ESC_VALUES),
      true,
    ],
    [
      'jury and televote',
      StageVotingMode.JURY_AND_TELEVOTE,
      system(ESC_VALUES),
      false,
    ],
    [
      'several to one entry',
      StageVotingMode.JURY_ONLY,
      system(ESC_VALUES),
      true,
    ],
    [
      'two douze-tier values',
      StageVotingMode.JURY_ONLY,
      system([12, 10, 5, 1], 2),
      false,
    ],
    ['no douze', StageVotingMode.JURY_ONLY, system([5, 3, 1], 0), false],
    ['only douze', StageVotingMode.JURY_ONLY, system([12, 10], 2), false],
    [
      'repeated values',
      StageVotingMode.JURY_ONLY,
      system([12, 5, 5, 1]),
      false,
    ],
  ])('make up the whole vote: %s', async (_, mode, points, multiple) => {
    await start(mode, points, multiple);

    for (let i = 0; i < points.length * VOTERS.length; i += 1) {
      giveNext();
    }

    expect(giver()).toBeNull();
    expect(cursor().phase).toBe('awaitingFinish');
    expectWholeBallots();

    board().advanceJuryScaleReveal();
    expect(current().isJuryVoting).toBe(false);
    expect(current().isOver).toBe(mode !== StageVotingMode.JURY_AND_TELEVOTE);
    expect(totals()).toEqual(ballotTotals());
  });

  // Every place to stop: mid-step, between steps, mid-spokesperson, the end.
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])(
    'leave the rest to Random after %i, with nothing given twice',
    async (count) => {
      const points = system([12, 10, 5, 1], 2);

      await start(StageVotingMode.JURY_ONLY, points);
      for (let i = 0; i < count; i += 1) giveNext();
      board().finishJuryScaleRevealRandomly();
      expectWholeBallots();

      await start(StageVotingMode.JURY_ONLY, points);
      for (let i = 0; i < count; i += 1) giveNext();
      for (let i = 0; i < 20 && cursor().phase !== 'awaitingFinish'; i += 1) {
        board().advanceJuryScaleReveal();
        expect(cursor().byHand).toBeUndefined();
        expect(cursor().given).toBeUndefined();
      }
      expectWholeBallots();
    },
  );

  it('follow a Random step, and end where Random goes on', async () => {
    await start();
    board().advanceJuryScaleReveal();
    giveNext();
    board().advanceJuryScaleReveal();

    expect(cursor()).toEqual({ stageId: 'GF', phase: 'scale', stepIndex: 2 });
    board().finishJuryScaleRevealRandomly();
    expectWholeBallots();
  });

  it('never go to the jury itself or to a country it gave points to', async () => {
    await start();
    give('E0');
    expect(board().juryScaleReveal).toBeNull();
    expect(Object.values(totals()).every((points) => points === 0)).toBe(true);

    // E0, E1 and E2 give their 1 to E13; E0's 2 can't go there.
    giveNext();
    giveNext();
    giveNext();
    give('E13');
    expect(totals().E13).toBe(3);
    give('nobody');
    expect(giver()).toMatchObject({ voter: { code: 'E0' } });

    // Nor can its 12, once the countdown is over.
    while (giver()!.pointsItem.value !== 12) board().advanceJuryScaleReveal();
    const before = totals().E13;

    give('E13');
    expect(totals().E13).toBe(before);
  });

  it('are taken back one at a time by Undo, ballot included', async () => {
    await start();
    giveNext();
    const after = { totals: totals(), ballot: matrix().E1, cursor: cursor() };

    giveNext();
    useScoreboardStore.temporal.getState().undo();

    expect(totals()).toEqual(after.totals);
    expect(matrix().E1).toEqual(after.ballot);
    expect(cursor()).toEqual(after.cursor);
  });

  it('keep the step on screen until it is complete', async () => {
    await start();
    giveNext();
    vi.advanceTimersByTime(60_000);
    expect(board().juryScaleRevealAwardsHidden).toBe(false);

    giveNext();
    giveNext();
    vi.advanceTimersByTime(60_000);
    expect(board().juryScaleRevealAwardsHidden).toBe(true);
  });

  it('drop a combined stage’s halves, as a pick on the board does', async () => {
    await start(StageVotingMode.COMBINED);
    const planned = matrix().E0.find((vote) => vote.points === 1)!.countryCode;
    const other = ENTRIES.find((code) => code !== planned && code !== 'E0')!;

    give(other);

    expect(board().predefinedVotes.GF.fromHalves).toBeUndefined();
    expect(board().predefinedVotes.GF.jury).toBeUndefined();
    expect(matrix().E0.find((vote) => vote.points === 1)?.countryCode).toBe(
      other,
    );
  });
});
