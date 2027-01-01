import { describe, expect, it } from 'vitest';

import lineup from '../../../../public/data/countries/countries-2027.json';

import { knownStatuses } from './participation';

import { PARTICIPATION_HISTORY } from '@/state/nextYear/participation';

const contest = (codes: string[]) => [
  {
    id: 'contest' as const,
    entries: codes.map((code) => ({ code, name: code })),
  },
];

describe('knownStatuses', () => {
  it('knows who is back, new and out in 2027', () => {
    const { statuses, extra } = knownStatuses({
      edition: { type: 'esc', year: 2027 },
      groups: contest(lineup.countries.map((c) => c.code)),
    });

    expect(statuses).toMatchObject({ CA: 'new', MK: 'back' });
    expect(extra.map((e) => e.code)).toEqual(['CZ']);
    expect(statuses.CZ).toBe('out');
    expect(statuses.SE).toBeUndefined();
  });

  it('compares with 2020, whose songs were chosen', () => {
    const year = 2021;
    const codes = Object.keys(PARTICIPATION_HISTORY.esc).filter((c) =>
      PARTICIPATION_HISTORY.esc[c].includes(year),
    );
    const { statuses, extra } = knownStatuses({
      edition: { type: 'esc', year },
      groups: contest(codes),
    });

    expect(Object.values(statuses).filter((s) => s === 'back')).toEqual([]);
    expect(extra.map((e) => e.code).sort()).toEqual(['AM', 'BY']);
  });

  it('knows nothing of a fan’s contest, or of the first edition', () => {
    const groups = contest(['SE', 'NO']);

    expect(knownStatuses({ edition: null, groups })).toEqual({
      statuses: {},
      extra: [],
    });
    expect(
      knownStatuses({ edition: { type: 'esc', year: 1956 }, groups }),
    ).toEqual({ statuses: {}, extra: [] });
  });
});
