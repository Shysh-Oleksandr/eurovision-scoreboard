import { describe, expect, it } from 'vitest';

import { resolveSnapshotParticipants, snapshotSongLookup } from './contestRows';

import type { ContestSnapshot } from '@/types/contestSnapshot';

const snapshot = (setup: Record<string, unknown>, extra = {}) =>
  ({ setup, ...extra } as unknown as ContestSnapshot);

describe('resolveSnapshotParticipants', () => {
  it('joins every stage line-up once, named the way the contest shows them', () => {
    const result = resolveSnapshotParticipants(
      snapshot(
        {
          stages: [
            { id: 'SF1', participants: ['SE', 'MK', 'XX'] },
            { id: 'GF', participants: ['SE', 'FR'] },
          ],
          entryOverrides: { MK: { name: 'F.Y.R. Macedonia' } },
        },
        {
          customEntriesUsed: [
            { code: 'XX', name: 'Atlantis', flag: 'https://cdn.example/a.png' },
          ],
        },
      ),
    );

    expect(result).toEqual([
      { code: 'SE', name: 'Sweden' },
      { code: 'MK', name: 'F.Y.R. Macedonia' },
      { code: 'XX', name: 'Atlantis', flag: 'https://cdn.example/a.png' },
      { code: 'FR', name: 'France' },
    ]);
  });
});

describe('snapshotSongLookup', () => {
  const saved = snapshot({
    baseYear: 2023,
    stages: [],
    entrySongs: { SE: { artist: 'Nova', song: 'Comet' }, FI: null },
  });
  const edition = {
    SE: { artist: 'Loreen', song: 'Tattoo' },
    FI: { artist: 'Käärijä', song: 'Cha Cha Cha' },
    NO: { artist: 'Alessandra', song: 'Queen of Kings' },
  };

  it('shows the contest’s own songs over its edition’s', () => {
    const songOf = snapshotSongLookup(saved, '2023', edition);

    expect(songOf('SE')).toEqual({ artist: 'Nova', song: 'Comet' });
    expect(songOf('FI')).toBeUndefined();
    expect(songOf('NO')).toEqual(edition.NO);
  });

  it('shows only its own once the contest is another year', () => {
    const songOf = snapshotSongLookup(saved, '2024', edition);

    expect(songOf('SE')).toEqual({ artist: 'Nova', song: 'Comet' });
    expect(songOf('NO')).toBeUndefined();
    expect(snapshotSongLookup(saved, undefined, edition)('NO')).toBe(undefined);
  });
});
