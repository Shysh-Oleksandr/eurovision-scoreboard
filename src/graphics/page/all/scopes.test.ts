import { describe, expect, it } from 'vitest';

import { buildScopes, openingScope, ScopeSources } from './scopes';

import { BaseCountry, Country, EventStage, StageVotingMode } from '@/models';

const NAMES: Record<string, string> = {
  AL: 'Albania',
  GR: 'Greece',
  NO: 'Norway',
  SE: 'Sweden',
  UA: 'Ukraine',
  'custom-gr': 'Greece',
  'custom-at': 'Atlantis',
};
const c = (code: string): BaseCountry => ({
  code,
  name: NAMES[code],
  ...(code === 'custom-at' ? { flag: 'https://x.app/a.png' } : {}),
});
const row = (code: string, points = 0) =>
  ({ ...c(code), points, juryPoints: points, televotePoints: 0 } as Country);
const stage = (
  id: string,
  countries: Country[],
  over: Partial<EventStage> = {},
): EventStage => ({
  id,
  name: id,
  order: { SF1: 0, SF2: 1, GF: 2 }[id] ?? 0,
  votingMode: StageVotingMode.JURY_ONLY,
  countries,
  isOver: false,
  isJuryVoting: true,
  ...over,
});
const toFinal = (amount: number) => [{ targetStageId: 'GF', amount }];
const everyone = ['SE', 'GR', 'AL', 'NO', 'UA'].map(c);
const build = (
  stages: EventStage[],
  over: Partial<ScopeSources> = {},
  isWinner = false,
  inView?: string,
) => {
  const scopes = buildScopes({
    participants: everyone,
    songOf: () => undefined,
    stages,
    ...over,
  });

  return {
    scopes,
    said: scopes.map(
      (s) => `${s.id} ${s.entries.map((e) => e.number ?? e.code).join()}`,
    ),
    opens: openingScope(scopes, { stages, inView, isWinner })?.id,
  };
};

describe('buildScopes', () => {
  it('without stages: the whole contest, A–Z, without numbers', () => {
    const { scopes, opens } = build([]);

    expect(scopes.map((s) => [s.id, s.hasOrder])).toEqual([['contest', false]]);
    expect(scopes[0].entries.map((e) => e.name)).toEqual([
      'Albania',
      'Greece',
      'Norway',
      'Sweden',
      'Ukraine',
    ]);
    expect(scopes[0].entries[0].number).toBeUndefined();
    expect(opens).toBe('contest');
  });

  it('before a show: every stage of the setup, starting with everyone', () => {
    const { said, opens } = build([
      stage('SF1', [row('SE'), row('GR')], {
        qualifiesTo: toFinal(1),
        runningOrder: ['SE', 'GR'],
      }),
      stage('SF2', [row('NO'), row('AL')], { qualifiesTo: toFinal(1) }),
      stage('GF', [row('UA')]),
    ]);

    expect(said).toEqual([
      'contest AL,GR,NO,SE,UA',
      'stage:SF1 1,2',
      'stage:SF2 AL,NO',
      'stage:GF UA',
    ]);
    expect(opens).toBe('contest');
  });

  it('numbers and points are the chosen stage’s', () => {
    const { scopes, opens } = build(
      [
        stage('SF1', [row('SE', 3), row('GR', 12), row('NO', 7)], {
          qualifiesTo: toFinal(2),
          runningOrder: ['NO', 'GR', 'SE'],
          isOver: true,
        }),
        stage('GF', [row('UA'), row('GR'), row('NO')], {
          runningOrder: ['GR', 'UA', 'NO'],
        }),
      ],
      {},
      false,
      'GF',
    );
    const of = (id: string) =>
      scopes
        .find((s) => s.id === id)!
        .entries.map((e) => [e.code, e.number, e.points]);

    expect(of('stage:SF1')).toEqual([
      ['NO', 1, 7],
      ['GR', 2, 12],
      ['SE', 3, 3],
    ]);
    // In the order they sang, with what they had there.
    expect(of('from:SF1')).toEqual([
      ['NO', 1, 7],
      ['GR', 2, 12],
    ]);
    expect(of('stage:GF')).toEqual([
      ['GR', 1, undefined],
      ['UA', 2, undefined],
      ['NO', 3, undefined],
    ]);
    expect(opens).toBe('stage:GF');
  });

  it('a contest of one stage is that stage, with its places', () => {
    const { said, opens } = build([
      stage(
        'GF',
        everyone.map((x) => row(x.code)),
        {
          runningOrder: ['UA', 'SE', 'GR', 'NO', 'AL'],
        },
      ),
    ]);

    expect(said).toEqual(['stage:GF 1,2,3,4,5']);
    expect(opens).toBe('stage:GF');
  });

  it('an order of others is none', () => {
    const { scopes } = build([
      stage(
        'GF',
        everyone.map((x) => row(x.code)),
        { runningOrder: ['FI'] },
      ),
    ]);

    expect(scopes[0].hasOrder).toBe(false);
    expect(scopes[0].entries[0].name).toBe('Albania');
  });

  it('two entries of a name, a picture as flag, and a place missing', () => {
    const own = [c('custom-gr'), c('GR'), c('custom-at')];
    const { scopes } = build(
      [
        stage(
          'GF',
          own.map((x) => row(x.code)),
          {
            runningOrder: ['custom-at', 'GR'],
          },
        ),
      ],
      { participants: own },
    );

    expect(scopes[0].entries).toEqual([
      {
        code: 'custom-at',
        name: 'Atlantis',
        flag: 'https://x.app/a.png',
        number: 1,
      },
      { code: 'GR', name: 'Greece', number: 2 },
      expect.objectContaining({ code: 'custom-gr', name: 'Greece' }),
    ]);
    expect(scopes[0].entries[2].number).toBeUndefined();
  });
});

describe('openingScope, for a winner', () => {
  const semi = (isOver: boolean) =>
    stage('SF1', [row('SE', 12), row('GR', 3)], {
      qualifiesTo: toFinal(1),
      isOver,
    });

  it('the final once everyone in it is known, whatever is on the board', () => {
    expect(
      build([semi(true), stage('GF', [row('UA'), row('SE')])], {}, true, 'SF1')
        .opens,
    ).toBe('stage:GF');
    expect(build([stage('GF', [row('UA'), row('SE')])], {}, true).opens).toBe(
      'stage:GF',
    );
  });

  it('everyone while a semi-final is open: anyone can still win', () => {
    expect(
      build([semi(false), stage('GF', [row('UA')])], {}, true, 'SF1').opens,
    ).toBe('contest');
    // Over, but its qualifiers aren't in the final yet.
    expect(
      build([semi(true), stage('GF', [row('UA')])], {}, true, 'SF1').opens,
    ).toBe('contest');
  });
});
