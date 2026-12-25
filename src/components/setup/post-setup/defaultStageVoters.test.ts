import { beforeEach, describe, expect, it } from 'vitest';

import {
  forgetDefaultVoters,
  getDefaultStageVoters,
  votersToKeepInSetup,
} from './defaultStageVoters';

import { Country, EventStage, StageVotingMode } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';

const entry = (code: string): Country => ({
  code,
  name: code,
  juryPoints: 0,
  televotePoints: 0,
  points: 0,
  lastReceivedPoints: null,
});

const stage = (id: string, codes: string[], voters?: string[]): EventStage => ({
  id,
  name: id,
  order: 0,
  votingMode: StageVotingMode.JURY_AND_TELEVOTE,
  countries: codes.map(entry),
  isOver: false,
  isJuryVoting: true,
  ...(voters
    ? { votingCountries: voters.map((code) => ({ code, name: code })) }
    : {}),
});

const codesOf = (list?: { code: string }[]) => list?.map((v) => v.code);

beforeEach(() => {
  // A three-stage contest: Stage 1 sends four to Stage 2, which sends two
  // to the final.
  useCountriesStore.setState({
    allCountriesForYear: [],
    customCountries: [],
    eventAssignments: {
      SE: 'S1',
      NO: 'S1',
      FI: 'S1',
      DK: 'S1',
      IS: 'S1',
      EE: 'S1',
      FR: 'GF',
      DE: 'GF',
    },
  });
});

describe('votersToKeepInSetup', () => {
  it('keeps nothing while the voters are the stage’s defaults', () => {
    const s2 = stage('S2', ['SE', 'NO', 'FI', 'DK']);

    expect(
      votersToKeepInSetup(s2, getDefaultStageVoters({ ...s2 })),
    ).toBeUndefined();
  });

  it('ignores voters kept from the last show when telling', () => {
    // The stage still carries last show's list: the defaults are its entries.
    const s2 = stage('S2', ['SE', 'NO', 'IS', 'EE'], ['SE', 'NO', 'FI', 'DK']);

    expect(
      votersToKeepInSetup(
        s2,
        ['SE', 'NO', 'IS', 'EE'].map((code) => ({ code, name: code })),
      ),
    ).toBeUndefined();
  });

  it('keeps a list the user changed, or reordered', () => {
    const s2 = stage('S2', ['SE', 'NO', 'FI', 'DK']);
    const more = ['SE', 'NO', 'FI', 'DK', 'FR'].map((code) => ({
      code,
      name: code,
    }));
    const reordered = ['DK', 'SE', 'NO', 'FI'].map((code) => ({
      code,
      name: code,
    }));

    expect(codesOf(votersToKeepInSetup(s2, more))).toEqual(codesOf(more));
    expect(codesOf(votersToKeepInSetup(s2, reordered))).toEqual(
      codesOf(reordered),
    );
  });
});

describe('forgetDefaultVoters (Next year)', () => {
  it('forgets voters that were the show’s entries, keeps changed ones', () => {
    const configured = [
      stage('S1', [], ['SE', 'NO', 'FI', 'DK', 'IS', 'EE']),
      // Kept by a stage setup before the fix: this show's qualifiers.
      stage('S2', [], ['NO', 'SE', 'DK', 'FI']),
      stage('GF', [], ['FR', 'DE', 'SE']),
    ];
    const finished = [
      stage('S1', ['SE', 'NO', 'FI', 'DK', 'IS', 'EE']),
      stage('S2', ['SE', 'NO', 'FI', 'DK']),
      stage('GF', ['FR', 'DE', 'SE', 'NO']),
    ];

    const result = forgetDefaultVoters(configured, finished);

    expect(result[0].votingCountries).toBeUndefined();
    expect(result[1].votingCountries).toBeUndefined();
    // Not every participant: the user's own list stays.
    expect(codesOf(result[2].votingCountries)).toEqual(['FR', 'DE', 'SE']);
  });

  it('forgets a final’s voters that were every participant', () => {
    const everyone = ['SE', 'NO', 'FI', 'DK', 'IS', 'EE', 'FR', 'DE'];
    const result = forgetDefaultVoters(
      [stage('GF', [], [...everyone].reverse())],
      [stage('GF', ['FR', 'DE', 'SE', 'NO'])],
    );

    expect(result[0].votingCountries).toBeUndefined();
  });
});
