import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  applyContestSnapshotToStores,
  buildContestSnapshotFromStores,
  SimulationLoadOptions,
} from './contestSnapshot';
import { startRealShow } from './realShow';

import { stageHasSplit } from '@/components/simulation/finalStats/statsRankings';
import {
  EditionHistory,
  HISTORY_YEARS,
  HistoryRound,
} from '@/data/history/editionHistory';
import { qualifiersByRanking } from '@/data/history/realShowSnapshot';
import { StageId, StageVotingMode } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { resolveStagePickQualifiers } from '@/state/scoreboard/stageOverrides';
import { getVoterChannelMode } from '@/state/scoreboard/voterChannels';
import { useScoreboardStore } from '@/state/scoreboardStore';
import type { Contest } from '@/types/contest';
import type { ContestSnapshot } from '@/types/contestSnapshot';

vi.mock('@/theme/playThemeSound', () => ({
  playThemeSound: vi.fn(),
  notifyThemeSoundStageFinished: vi.fn(),
  isVotingPointsValueDouzeTier: vi.fn(() => false),
  playThemeSoundPointsAwardedIfNonDouze: vi.fn(),
  playThemeSoundTelevoteRevealIfNonDouze: vi.fn(),
}));
vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));

/*
 * Every real show, played through the real stores: replayed, each stage's
 * votes given out to the end, then on to the next stage as Continue does.
 * The board must end where the real show ended.
 */

/** `fetch` answering with the lineup and history files from `public/`. */
const servePublicFiles = () =>
  vi.stubGlobal('fetch', async (url: string) => {
    const file = path.join(
      process.cwd(),
      'public',
      url.split('?')[0].replace(/^https?:\/\/[^/]+/, ''),
    );

    return fs.existsSync(file)
      ? new Response(fs.readFileSync(file, 'utf8'), { status: 200 })
      : new Response('', { status: 404 });
  });

const readHistory = (year: number): EditionHistory =>
  JSON.parse(
    fs.readFileSync(
      path.join(process.cwd(), 'public', 'data', 'history', `esc-${year}.json`),
      'utf8',
    ),
  );

const currentStage = () => useScoreboardStore.getState().getCurrentStage()!;

/** Gives out the stage's every vote, as "At random" for the whole stage does. */
const playStage = () => {
  const { votingMode } = currentStage();

  if (votingMode !== StageVotingMode.TELEVOTE_ONLY) {
    useScoreboardStore.getState().finishJuryVotingRandomly();
  }
  if (
    votingMode === StageVotingMode.TELEVOTE_ONLY ||
    votingMode === StageVotingMode.JURY_AND_TELEVOTE
  ) {
    useScoreboardStore.getState().finishTelevoteVotingRandomly();
  }
};

/** What Continue does between stages in a real show. */
const continueToNextStage = async () => {
  const store = useScoreboardStore.getState();

  if (!store.getNextStage()?.isPreparedForNextStage) {
    store.prepareForNextStage();
  }
  await useScoreboardStore.getState().continueToNextPhase();
};

const expectRealPoints = (round: HistoryRound) => {
  const board = new Map(currentStage().countries.map((c) => [c.code, c]));

  expect([...board.keys()].sort()).toEqual(
    round.entries.map((entry) => entry.code).sort(),
  );
  round.entries.forEach((entry) => {
    const country = board.get(entry.code)!;

    expect(country.points, entry.code).toBe(entry.points);
    if (entry.jury !== undefined) {
      expect(country.juryPoints, entry.code).toBe(entry.jury);
      expect(country.televotePoints, entry.code).toBe(entry.televote);
    }
  });
};

describe('replaying a real show', () => {
  beforeEach(() => {
    servePublicFiles();
    useGeneralStore.setState({ isGfOnly: false });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows its points with Pick the qualifiers on, and only there', async () => {
    useGeneralStore.getState().setSettings({ isPickQualifiersMode: true });

    try {
      await startRealShow({ year: 2026 });

      const isPicked = () =>
        resolveStagePickQualifiers(
          currentStage(),
          useGeneralStore.getState().settings,
        );

      expect(currentStage().id).toBe(StageId.SF1);
      expect(isPicked()).toBe(false);
      playStage();
      await continueToNextStage();
      expect(currentStage().id).toBe(StageId.SF2);
      expect(isPicked()).toBe(false);
      // The setup's own stages still follow the setting.
      useCountriesStore
        .getState()
        .configuredEventStages.forEach((stage) =>
          expect(stage.overrides?.pickQualifiers).toBeUndefined(),
        );
    } finally {
      useGeneralStore.getState().setSettings({ isPickQualifiersMode: false });
    }
  });

  it.each(HISTORY_YEARS)('%i ends as it really did', async (year) => {
    const history = readHistory(year);

    await startRealShow({ year });

    const state = useScoreboardStore.getState();

    expect(state.realShow).toEqual({ year });
    expect(state.isReplayingSavedVotes).toBe(true);
    expect(state.eventStages.map((stage) => stage.id)).toEqual(
      history.rounds.map((round) => round.stage),
    );
    expect(useGeneralStore.getState().year).toBe(String(year));

    for (const round of history.rounds) {
      const stage = currentStage();

      expect(stage.id).toBe(round.stage);
      // The real running order, the final's included.
      expect(stage.countries.map((c) => c.code)).toEqual(
        round.entries.map((entry) => entry.code),
      );

      playStage();
      expectRealPoints(round);

      if (round.stage === StageId.GF) {
        const winner = round.entries.find((entry) => entry.place === 1);

        expect(useScoreboardStore.getState().winnerCountry?.code).toBe(
          winner?.code,
        );
      } else {
        // Whoever the stage puts through really qualified.
        const qualified = currentStage()
          .countries.filter((c) =>
            c.qualifiedFromStageIds?.includes(round.stage),
          )
          .map((c) => c.code);
        const real = round.entries
          .filter((entry) => entry.qualified)
          .map((entry) => entry.code);

        expect(qualified).toHaveLength(qualifiersByRanking(round));
        expect(real).toEqual(expect.arrayContaining(qualified));

        await continueToNextStage();
      }
    }
  });

  it('replays only the final in Grand Final only mode', async () => {
    useGeneralStore.setState({ isGfOnly: true });

    await startRealShow({ year: 2008 });

    const final = readHistory(2008).rounds.find(
      (round) => round.stage === StageId.GF,
    )!;
    const stages = useScoreboardStore.getState().eventStages;

    expect(stages.map((stage) => stage.id)).toEqual([StageId.GF]);
    // The 2004–2008 finals: one televote ballot per country, read out.
    expect(stages[0].votingMode).toBe(StageVotingMode.COMBINED);

    playStage();
    expectRealPoints(final);
    expect(useScoreboardStore.getState().winnerCountry?.code).toBe('RU');
  });

  it.each([
    [2009, undefined, 'points'],
    [2011, 'points', 'points'],
    [2012, 'points', 'points'],
    [2013, undefined, undefined],
    [2014, undefined, undefined],
  ] as const)(
    '%i combines each country’s halves by that year’s rule',
    async (year, semiCombineBy, finalCombineBy) => {
      await startRealShow({ year });

      const stages = useScoreboardStore.getState().eventStages;
      const configured = useCountriesStore.getState().configuredEventStages;
      const final = stages.find((stage) => stage.id === StageId.GF)!;
      const semi = stages.find((stage) => stage.id === StageId.SF1)!;

      // Points added up to 2012 (2009's semi-finals were televote only),
      // ranks added (nothing stored) from 2013.
      expect(final.combineBy).toBe(finalCombineBy);
      expect(semi.combineBy).toBe(semiCombineBy);
      expect(
        configured.find((stage) => stage.id === StageId.GF)?.combineBy,
      ).toBe(finalCombineBy);
    },
  );

  it('shows a 2004–2008 final as one televote ballot per country', async () => {
    useGeneralStore.setState({ isGfOnly: true });

    await startRealShow({ year: 2006 });

    const [final] = useScoreboardStore.getState().eventStages;
    const votes = useScoreboardStore.getState().predefinedVotes[final.id];
    const voters = final.votingCountries ?? [];

    expect(final.votingMode).toBe(StageVotingMode.COMBINED);
    // Every voter votes with its televote, which is its whole ballot.
    expect(voters.length).toBeGreaterThan(30);
    // Serbia & Montenegro voted without an entry, 11th in the final.
    expect(voters[10].code).toBe('CS');
    voters.forEach((voter) =>
      expect(getVoterChannelMode(voter.code, final.voterChannels)).toBe(
        'televote',
      ),
    );
    expect(votes.fromHalves).toBe(true);
    expect(votes.jury).toBeUndefined();
    expect(votes.combined).toEqual(votes.televote);
    // So the stats split it: all of it is televote.
    expect(stageHasSplit(final, votes)).toBe(true);

    playStage();
    expect(useScoreboardStore.getState().winnerCountry?.code).toBe('FI');
  });

  it('starts over as the real show', async () => {
    await startRealShow({ year: 2023 });
    playStage();

    expect(useScoreboardStore.getState().eventStages[0].isOver).toBe(true);

    await startRealShow({ year: 2023 });

    const stage = currentStage();

    expect(stage.id).toBe(StageId.SF1);
    expect(stage.isOver).toBe(false);
    expect(stage.countries.every((c) => c.points === 0)).toBe(true);
  });

  it('ends with Leave or a new Start', async () => {
    await startRealShow({ year: 2023 });
    useScoreboardStore.getState().leaveEvent();

    expect(useScoreboardStore.getState().realShow).toBeNull();
    expect(useScoreboardStore.getState().isReplayingSavedVotes).toBe(false);
  });
});

/** Each finalist's points from the final's ballots, minus the left-out ones. */
const pointsFrom = (
  round: HistoryRound,
  channels: ('jury' | 'televote' | 'combined')[],
  leftOut: string[] = [],
) => {
  const points = new Map(round.entries.map((entry) => [entry.code, 0]));

  channels.forEach((channel) =>
    Object.entries(round.ballots[channel] ?? {}).forEach(([voter, ballot]) => {
      if (leftOut.includes(voter)) return;
      Object.entries(ballot).forEach(([code, value]) =>
        points.set(code, (points.get(code) ?? 0) + value),
      );
    }),
  );

  return Object.fromEntries(points);
};

const boardPoints = () =>
  Object.fromEntries(currentStage().countries.map((c) => [c.code, c.points]));

const finalOf = (year: number) =>
  readHistory(year).rounds.find((round) => round.stage === StageId.GF)!;

describe('what if…', () => {
  beforeEach(() => {
    servePublicFiles();
    useGeneralStore.setState({ isGfOnly: false });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('replays the final with the juries only', async () => {
    await startRealShow({ year: 2019, whatIf: { only: 'jury' } });

    const final = finalOf(2019);
    const state = useScoreboardStore.getState();

    expect(state.realShow).toEqual({ year: 2019, whatIf: { only: 'jury' } });
    // The show is the final; the setup keeps the real edition.
    expect(state.eventStages.map((stage) => stage.id)).toEqual([StageId.GF]);
    expect(
      useCountriesStore
        .getState()
        .configuredEventStages.map((stage) => stage.id),
    ).toEqual([StageId.SF1, StageId.SF2, StageId.GF]);
    expect(currentStage().votingMode).toBe(StageVotingMode.JURY_ONLY);
    expect(currentStage().countries.map((c) => c.code)).toEqual(
      final.entries.map((entry) => entry.code),
    );

    playStage();

    expect(boardPoints()).toEqual(pointsFrom(final, ['jury']));
    // North Macedonia won the 2019 jury vote.
    expect(useScoreboardStore.getState().winnerCountry?.code).toBe('MK');
  });

  it('replays the final with the televote only', async () => {
    await startRealShow({ year: 2019, whatIf: { only: 'televote' } });

    expect(currentStage().votingMode).toBe(StageVotingMode.TELEVOTE_ONLY);

    playStage();

    expect(boardPoints()).toEqual(pointsFrom(finalOf(2019), ['televote']));
    expect(useScoreboardStore.getState().winnerCountry?.code).toBe('NO');
  });

  it('leaves out the Rest of the World and a country', async () => {
    await startRealShow({
      year: 2023,
      whatIf: { withoutRestOfWorld: true, leftOut: ['CY'] },
    });

    const final = finalOf(2023);
    const voters = useCountriesStore
      .getState()
      .getStageVotingCountries(undefined, { channel: 'all' })
      .map((voter) => voter.code);

    expect(currentStage().votingMode).toBe(StageVotingMode.JURY_AND_TELEVOTE);
    expect(voters).not.toContain('WW');
    expect(voters).not.toContain('CY');

    playStage();

    expect(boardPoints()).toEqual(
      pointsFrom(final, ['jury', 'televote'], ['WW', 'CY']),
    );
  });

  it('keeps a left-out country singing, in a final of one ballot each', async () => {
    await startRealShow({ year: 2008, whatIf: { leftOut: ['GR'] } });

    const final = finalOf(2008);

    expect(currentStage().votingMode).toBe(StageVotingMode.COMBINED);
    expect(currentStage().countries.map((c) => c.code)).toContain('GR');

    playStage();

    expect(boardPoints()).toEqual(pointsFrom(final, ['televote'], ['GR']));
  });

  it('leaves out several countries', async () => {
    const leftOut = ['GR', 'CY', 'MT', 'SM'];

    await startRealShow({ year: 2021, whatIf: { leftOut } });

    const voters = useCountriesStore
      .getState()
      .getStageVotingCountries(undefined, { channel: 'all' })
      .map((voter) => voter.code);

    expect(voters.filter((code) => leftOut.includes(code))).toEqual([]);
    // Every one that sang in the final still does.
    expect(currentStage().countries.map((c) => c.code)).toEqual(
      finalOf(2021).entries.map((entry) => entry.code),
    );

    playStage();

    expect(boardPoints()).toEqual(
      pointsFrom(finalOf(2021), ['jury', 'televote'], leftOut),
    );
  });

  it('starts over as the same what-if', async () => {
    const whatIf = { only: 'jury' as const };

    await startRealShow({ year: 2021, whatIf });
    playStage();
    await startRealShow(useScoreboardStore.getState().realShow!);

    expect(useScoreboardStore.getState().realShow).toEqual({
      year: 2021,
      whatIf,
    });
    expect(currentStage().isOver).toBe(false);
    expect(currentStage().votingMode).toBe(StageVotingMode.JURY_ONLY);
  });
});

describe('saving a real show', () => {
  beforeEach(() => {
    servePublicFiles();
    useGeneralStore.setState({ isGfOnly: false });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const savedSetup = () =>
    (buildContestSnapshotFromStores() as ContestSnapshot).setup;

  /** Saves what's on the board and opens it again, as the Contests list does. */
  const saveAndLoad = async (
    simulationLoadOption = SimulationLoadOptions.RESULTS,
  ) => {
    const saved = buildContestSnapshotFromStores() as ContestSnapshot;

    await applyContestSnapshotToStores(
      saved,
      {
        name: 'Eurovision',
        year: 2023,
        hostingCountryCode: 'GB',
      } as Contest,
      false,
      {
        generalInfo: true,
        theme: false,
        setup: true,
        simulation: true,
        simulationLoadOption,
      },
    );
  };

  it('marks a replay and a what-if as the real show', async () => {
    await startRealShow({ year: 2023 });
    expect(useScoreboardStore.getState().holdsRealShowVotes).toBe(true);
    expect(savedSetup().realShow).toBe(true);

    playStage();
    expect(savedSetup().realShow).toBe(true);

    await startRealShow({ year: 2019, whatIf: { only: 'jury' } });
    expect(savedSetup().realShow).toBe(true);
  });

  it('keeps the mark on a saved replay opened and saved again', async () => {
    await startRealShow({ year: 2023 });
    playStage();
    await saveAndLoad();

    // Opened, it's an ordinary contest on screen, but its votes are real.
    expect(useScoreboardStore.getState().realShow).toBeNull();
    expect(useScoreboardStore.getState().holdsRealShowVotes).toBe(true);
    expect(savedSetup().realShow).toBe(true);

    await saveAndLoad(SimulationLoadOptions.PRESENTATION);
    expect(savedSetup().realShow).toBe(true);
  });

  it('drops the mark with a new Start or Leave', async () => {
    await startRealShow({ year: 2023 });
    await useScoreboardStore.getState().startEvent();

    expect(useScoreboardStore.getState().holdsRealShowVotes).toBe(false);
    expect(savedSetup()).not.toHaveProperty('realShow');

    await startRealShow({ year: 2023 });
    await saveAndLoad();
    useScoreboardStore.getState().leaveEvent();

    expect(savedSetup()).not.toHaveProperty('realShow');
  });

  it('never marks an ordinary contest, even one opened after a replay', async () => {
    await startRealShow({ year: 2023 });
    await useScoreboardStore.getState().startEvent();
    // An ordinary save of this edition, opened again.
    await saveAndLoad();

    expect(useScoreboardStore.getState().holdsRealShowVotes).toBe(false);
    expect(savedSetup()).not.toHaveProperty('realShow');
  });
});
