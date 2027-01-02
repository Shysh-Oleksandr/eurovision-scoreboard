import { describe, expect, it } from 'vitest';

import { Country, EventStage, StageVotingMode } from '../../models';

import {
  getBallotChannel,
  isTelevoteByCountry,
  resolveTelevoteGiving,
  TelevoteChoice,
} from './televoteGiving';

const { JURY_AND_TELEVOTE, TELEVOTE_ONLY, JURY_ONLY, COMBINED } =
  StageVotingMode;

const stageOf = (fields: Partial<EventStage> = {}): EventStage => ({
  id: 'GF',
  name: 'Grand Final',
  order: 0,
  votingMode: JURY_AND_TELEVOTE,
  countries: [{ code: 'SE' } as Country, { code: 'NO' } as Country],
  isOver: false,
  isJuryVoting: false,
  ...fields,
});

const choice = (fields: Partial<TelevoteChoice> = {}): TelevoteChoice => ({
  televoteGiving: 'country',
  enableClassicSimulationLayout: false,
  isPickQualifiersMode: false,
  ...fields,
});

const finished = [
  { code: 'SE', isVotingFinished: true } as Country,
  { code: 'NO' } as Country,
];

describe('how the televote is given', () => {
  it('is totals for a value it doesn’t know', () => {
    expect(resolveTelevoteGiving(undefined)).toBe('total');
    expect(resolveTelevoteGiving('region')).toBe('total');
    expect(resolveTelevoteGiving('country')).toBe('country');
  });

  it.each([
    [JURY_AND_TELEVOTE, true],
    [TELEVOTE_ONLY, true],
    [JURY_ONLY, false],
    [COMBINED, false],
  ])('%s: %s', (votingMode, expected) => {
    expect(isTelevoteByCountry(stageOf({ votingMode }), choice())).toBe(
      expected,
    );
  });

  it('follows the stage’s own choice before Settings', () => {
    const own = (televoteByCountry: boolean) =>
      stageOf({ overrides: { televoteByCountry } });

    expect(
      isTelevoteByCountry(own(true), choice({ televoteGiving: 'total' })),
    ).toBe(true);
    expect(isTelevoteByCountry(own(false), choice())).toBe(false);
  });

  it('isn’t for the classic layout, picked qualifiers or typed totals', () => {
    const semi = stageOf({
      qualifiesTo: [{ targetStageId: 'X', amount: 1 }],
    });

    expect(
      isTelevoteByCountry(
        stageOf(),
        choice({ enableClassicSimulationLayout: true }),
      ),
    ).toBe(false);
    expect(
      isTelevoteByCountry(semi, choice({ isPickQualifiersMode: true })),
    ).toBe(false);
    expect(isTelevoteByCountry(stageOf(), choice(), { GF: { SE: 40 } })).toBe(
      false,
    );
  });

  it('goes on as it started, whatever the choice is', () => {
    const started = stageOf({ televoteByCountry: true });

    expect(
      isTelevoteByCountry(
        started,
        choice({
          televoteGiving: 'total',
          enableClassicSimulationLayout: true,
        }),
      ),
    ).toBe(true);
    expect(
      isTelevoteByCountry(stageOf({ countries: finished }), choice()),
    ).toBe(false);
  });
});

describe('whose ballots are given now', () => {
  it('goes from the juries to the televote', () => {
    expect(getBallotChannel(stageOf({ isJuryVoting: true }), choice())).toBe(
      'jury',
    );
    expect(getBallotChannel(stageOf(), choice())).toBe('televote');
    expect(
      getBallotChannel(
        stageOf({ isJuryVoting: true, votingMode: COMBINED }),
        choice(),
      ),
    ).toBe('combined');
  });

  it('is nobody’s with totals, and once the stage is over', () => {
    expect(
      getBallotChannel(stageOf(), choice({ televoteGiving: 'total' })),
    ).toBeNull();
    expect(
      getBallotChannel(
        stageOf({ isOver: true, televoteByCountry: true }),
        choice(),
      ),
    ).toBeNull();
    expect(getBallotChannel(undefined, choice())).toBeNull();
  });
});
