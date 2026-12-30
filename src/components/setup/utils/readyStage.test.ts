import { beforeEach, describe, expect, it } from 'vitest';

import { needsStageSetup } from './readyStage';

import { Country, EventStage, StageVotingMode } from '@/models';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';

const CODES = ['SE', 'NO', 'FI', 'DK', 'IS', 'EE'];

const stage = (change: Partial<EventStage> = {}): EventStage => ({
  id: 'GF',
  name: 'Grand Final',
  order: 0,
  votingMode: StageVotingMode.JURY_AND_TELEVOTE,
  countries: CODES.map((code) => ({ code, name: code } as Country)),
  isOver: false,
  isJuryVoting: true,
  ...change,
});

const setting = (change: {
  showStageSetup?: boolean;
  enablePredefinedVotes?: boolean;
}) => useGeneralStore.getState().setSettings(change);

describe('when the stage setup still opens by itself', () => {
  beforeEach(() => {
    setting({ showStageSetup: false, enablePredefinedVotes: false });
    useCountriesStore.setState({
      eventAssignments: Object.fromEntries(CODES.map((code) => [code, 'GF'])),
    });
  });

  it('doesn’t for a stage that’s ready', () => {
    expect(needsStageSetup(stage())).toBe(false);
  });

  it('does when the fan asked for it every time', () => {
    setting({ showStageSetup: true });
    expect(needsStageSetup(stage())).toBe(true);
  });

  it('does for votes set by hand, in Settings or on the stage', () => {
    expect(
      needsStageSetup(stage({ overrides: { enablePredefinedVotes: true } })),
    ).toBe(true);
    setting({ enablePredefinedVotes: true });
    expect(needsStageSetup(stage())).toBe(true);
    expect(
      needsStageSetup(stage({ overrides: { enablePredefinedVotes: false } })),
    ).toBe(false);
  });

  it('does when nobody would vote in the jury', () => {
    const votingCountries = [{ code: 'SE', name: 'Sweden' }];
    const voterChannels = { SE: 'televote' as const };

    expect(needsStageSetup(stage({ votingCountries, voterChannels }))).toBe(
      true,
    );
    expect(
      needsStageSetup(
        stage({
          votingCountries,
          voterChannels,
          votingMode: StageVotingMode.TELEVOTE_ONLY,
        }),
      ),
    ).toBe(false);
  });
});
