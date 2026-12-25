import { describe, expect, it } from 'vitest';

import {
  countVotersByChannel,
  filterVotersByChannel,
  getEffectiveVoterChannels,
  getStagePhaseChannel,
  getVoterChannelMode,
  isVoterInChannel,
  normalizeVoterChannels,
  stageUsesChannel,
} from './voterChannels';

import { StageVotingMode } from '@/models';

const voters = [
  { code: 'SE', name: 'Sweden' },
  { code: 'GR', name: 'Greece' },
  { code: 'WW', name: 'Rest of the World' },
];

describe('voterChannels', () => {
  it('defaults every voter to both, except WW which is televote-only', () => {
    expect(getVoterChannelMode('SE')).toBe('both');
    expect(getVoterChannelMode('WW')).toBe('televote');
    expect(isVoterInChannel('WW', 'jury')).toBe(false);
    // On a combined stage every voter gives a ballot (WW's is all televote).
    expect(isVoterInChannel('WW', 'combined')).toBe(true);
    expect(isVoterInChannel('WW', 'televote')).toBe(true);
  });

  it('honours overrides', () => {
    const voterChannels = { WW: 'both', GR: 'televote', SE: 'jury' } as const;

    expect(filterVotersByChannel(voters, 'jury', voterChannels)).toEqual([
      voters[0],
      voters[2],
    ]);
    expect(filterVotersByChannel(voters, 'televote', voterChannels)).toEqual([
      voters[1],
      voters[2],
    ]);
    expect(filterVotersByChannel(voters, 'all', voterChannels)).toEqual(voters);
    expect(countVotersByChannel(voters, voterChannels)).toEqual({
      jury: 2,
      televote: 2,
    });
  });

  it('keeps legacy behaviour without overrides', () => {
    expect(filterVotersByChannel(voters, 'jury')).toEqual(voters.slice(0, 2));
    expect(filterVotersByChannel(voters, 'televote')).toEqual(voters);
  });

  it('normalizes overrides against the voter list', () => {
    expect(
      normalizeVoterChannels(voters, {
        SE: 'both',
        WW: 'televote',
        GR: 'jury',
        NO: 'televote',
      }),
    ).toEqual({ GR: 'jury' });
    expect(normalizeVoterChannels(voters, { SE: 'both' })).toBeUndefined();
    expect(normalizeVoterChannels(voters, { WW: 'both' })).toEqual({
      WW: 'both',
    });
  });

  it('pauses overrides outside Jury and Televote and Combined', () => {
    const voterChannels = { WW: 'both', GR: 'televote' } as const;

    expect(
      getEffectiveVoterChannels({
        votingMode: StageVotingMode.JURY_AND_TELEVOTE,
        voterChannels,
      }),
    ).toBe(voterChannels);
    expect(
      getEffectiveVoterChannels({
        votingMode: StageVotingMode.COMBINED,
        voterChannels,
      }),
    ).toBe(voterChannels);
    expect(
      getEffectiveVoterChannels({
        votingMode: StageVotingMode.JURY_ONLY,
        voterChannels,
      }),
    ).toBeUndefined();
  });

  it('resolves the phase channel from the voting mode', () => {
    expect(
      getStagePhaseChannel({
        votingMode: StageVotingMode.JURY_AND_TELEVOTE,
        isJuryVoting: true,
      }),
    ).toBe('jury');
    expect(
      getStagePhaseChannel({
        votingMode: StageVotingMode.JURY_AND_TELEVOTE,
        isJuryVoting: false,
      }),
    ).toBe('televote');
    expect(
      getStagePhaseChannel({
        votingMode: StageVotingMode.COMBINED,
        isJuryVoting: true,
      }),
    ).toBe('combined');
    expect(
      getStagePhaseChannel({
        votingMode: StageVotingMode.TELEVOTE_ONLY,
        isJuryVoting: false,
      }),
    ).toBe('televote');
    // A combined stage reads its combined ballots: no half needs a voter.
    expect(stageUsesChannel(StageVotingMode.COMBINED, 'televote')).toBe(false);
    expect(stageUsesChannel(StageVotingMode.COMBINED, 'jury')).toBe(false);
    expect(stageUsesChannel(StageVotingMode.JURY_ONLY, 'jury')).toBe(true);
  });

  it('keeps a juror in the jury, whatever is stored for it (docs/jurors.md)', () => {
    expect(getVoterChannelMode('juror-1')).toBe('jury');
    expect(getVoterChannelMode('juror-1', { 'juror-1': 'televote' })).toBe(
      'jury',
    );
    expect(isVoterInChannel('juror-1', 'jury')).toBe(true);
    expect(isVoterInChannel('juror-1', 'televote')).toBe(false);
    expect(isVoterInChannel('juror-1', 'combined')).toBe(true);
    // A Televote only stage reads no juror.
    expect(
      filterVotersByChannel(
        [...voters, { code: 'juror-1', name: 'Juror 1' }],
        'televote',
        getEffectiveVoterChannels({
          votingMode: StageVotingMode.TELEVOTE_ONLY,
          voterChannels: undefined,
        }),
      ).map((v) => v.code),
    ).toEqual(['SE', 'GR', 'WW']);
    // Nothing is stored for a juror.
    expect(
      normalizeVoterChannels([{ code: 'juror-1', name: 'Juror 1' }], {
        'juror-1': 'both',
      }),
    ).toBeUndefined();
  });
});
