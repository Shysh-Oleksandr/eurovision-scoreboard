import fs from 'node:fs';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getDefaultStageVoters } from './defaultStageVoters';

import type { Year } from '@/config';
import { Country, EventStage, StageId, StageVotingMode } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';

/*
 * Serbia & Montenegro withdrew from Eurovision 2006 but voted in both
 * shows: the lineup file lists it under `voters`.
 */

const stage = (id: string): EventStage => {
  const { eventAssignments, getAllCountries } = useCountriesStore.getState();

  return {
    id,
    name: id,
    order: 0,
    votingMode: StageVotingMode.TELEVOTE_ONLY,
    countries: getAllCountries().filter(
      (c) => eventAssignments[c.code] === id,
    ) as Country[],
    isOver: false,
    isJuryVoting: false,
  };
};

const votersOf = (id: string) =>
  getDefaultStageVoters(stage(id)).map((voter) => voter.code);

const setYear = (contestYear: string) =>
  useGeneralStore.setState((state) => ({
    settings: { ...state.settings, contestType: 'esc', contestYear },
  }));

/** The edition, with everyone where the setup puts them. */
const openEdition = async (year: string) => {
  setYear(year);
  await useCountriesStore.getState().updateCountriesForYear(year as Year);
  useCountriesStore.setState((state) => ({
    eventAssignments: Object.fromEntries(
      state.allCountriesForYear.map((c) => [
        c.code,
        c.semiFinalGroup ?? StageId.GF,
      ]),
    ),
  }));
};

describe('countries that voted without an entry', () => {
  beforeEach(async () => {
    vi.stubGlobal('fetch', async (url: string) => {
      const file = url.split('?')[0].replace(/^https?:\/\/[^/]+/, '');

      return new Response(
        fs.readFileSync(path.join(process.cwd(), 'public', file), 'utf8'),
      );
    });
    await openEdition('2006');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('vote in both shows by default, without taking part', () => {
    const final = votersOf(StageId.GF);

    expect(final).toHaveLength(38);
    // In its place among the participants, not at the end.
    expect(final.indexOf('CS')).toBeGreaterThan(0);
    expect(final.indexOf('CS')).toBeLessThan(37);
    expect(votersOf(StageId.SF1)).toHaveLength(38);
    expect(votersOf(StageId.SF1)).toContain('CS');

    const { allCountriesForYear, getContestParticipants } =
      useCountriesStore.getState();

    expect(allCountriesForYear.map((c) => c.code)).not.toContain('CS');
    expect(getContestParticipants().map((c) => c.code)).not.toContain('CS');
  });

  it('are among the year’s real voters, in spokesperson order', () => {
    const { getInitialVotingCountries } = useCountriesStore.getState();

    expect(getInitialVotingCountries(StageId.GF)[10].code).toBe('CS');
    expect(getInitialVotingCountries(StageId.SF1).map((c) => c.code)).toContain(
      'CS',
    );
  });

  it('don’t vote twice when the user adds them to the contest', () => {
    useCountriesStore.setState((state) => ({
      eventAssignments: { ...state.eventAssignments, CS: StageId.SF1 },
    }));

    [StageId.SF1, StageId.GF].forEach((id) =>
      expect(votersOf(id).filter((code) => code === 'CS')).toHaveLength(1),
    );
  });

  it('don’t vote once the contest is another year’s', () => {
    setYear('2007');

    expect(votersOf(StageId.GF)).not.toContain('CS');
    expect(votersOf(StageId.SF1)).not.toContain('CS');
  });

  it('don’t vote in a contest of the user’s own few countries', () => {
    useCountriesStore.setState({
      eventAssignments: { SE: StageId.GF, NO: StageId.GF, FI: StageId.GF },
    });

    expect(votersOf(StageId.GF).sort()).toEqual(['FI', 'NO', 'SE']);
  });

  it('leave with their edition', async () => {
    await openEdition('2007');

    expect(useCountriesStore.getState().lineupVoters.voters).toEqual([]);
    expect(votersOf(StageId.GF)).not.toContain('CS');
  });
});
