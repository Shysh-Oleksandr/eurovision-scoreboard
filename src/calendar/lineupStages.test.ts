import { describe, expect, it } from 'vitest';

import { lineupStages } from './lineupStages';

import type { ContestSnapshot } from '@/types/contestSnapshot';

const snapshot = (
  stages: ContestSnapshot['setup']['stages'],
  extra: Partial<ContestSnapshot> = {},
  entryOverrides?: ContestSnapshot['setup']['entryOverrides'],
) =>
  ({
    setup: { baseYear: 2027, stages, entryOverrides },
    ...extra,
  } as unknown as ContestSnapshot);

const names: Record<string, string> = {
  SE: 'Sweden',
  UA: 'Ukraine',
  IT: 'Italy',
  MK: 'North Macedonia',
};
const countryName = (code: string) => names[code];

describe('lineupStages', () => {
  it('lists every stage in order with the qualifiers it takes', () => {
    const { stages, total } = lineupStages(
      snapshot([
        { id: 'gf', name: 'Grand Final', order: 2, participants: ['IT'] },
        {
          id: 'sf1',
          name: 'Semi-Final 1',
          order: 0,
          participants: ['UA', 'SE'],
          qualifiesTo: [{ targetStageId: 'gf', amount: 1 }],
        },
        {
          id: 'sf2',
          name: 'Semi-Final 2',
          order: 1,
          participants: ['MK'],
          qualifiesTo: [{ targetStageId: 'gf', amount: 1 }],
        },
      ]),
      countryName,
    );

    expect(stages.map((s) => s.id)).toEqual(['sf1', 'sf2', 'gf']);
    expect(stages[0].entries.map((e) => e.name)).toEqual(['Ukraine', 'Sweden']);
    expect(stages[2].qualifiers).toBe(2);
    expect(stages[0].qualifiers).toBe(0);
    expect(total).toBe(4);
  });

  it('counts an entry in two stages once and drops empty stages', () => {
    const { stages, total } = lineupStages(
      snapshot([
        { id: 'a', name: 'Heat', order: 0, participants: ['SE', 'UA'] },
        { id: 'b', name: 'Final', order: 1, participants: ['SE'] },
        { id: 'c', name: 'Empty', order: 2, participants: [] },
      ]),
      countryName,
    );

    expect(stages.map((s) => s.id)).toEqual(['a', 'b']);
    expect(total).toBe(2);
  });

  it('uses the contest’s own names and flags', () => {
    const { stages } = lineupStages(
      snapshot(
        [
          {
            id: 'f',
            name: 'Final',
            order: 0,
            participants: ['MK', 'CUSTOM-1'],
          },
        ],
        {
          customEntriesUsed: [
            { code: 'CUSTOM-1', name: 'Atlantis', flag: 'https://x/a.png' },
          ],
        } as unknown as Partial<ContestSnapshot>,
        { MK: { name: 'F.Y.R. Macedonia' } },
      ),
      countryName,
    );

    expect(stages[0].entries.map((e) => e.name)).toEqual([
      'F.Y.R. Macedonia',
      'Atlantis',
    ]);
    expect(stages[0].entries[1].flag).toBe('https://x/a.png');
  });
});
