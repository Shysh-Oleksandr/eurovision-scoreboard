import { describe, expect, it } from 'vitest';

import { buildEditions } from './useContestField';

describe('the contest picker’s editions', () => {
  const marks = (showEditionLogos: boolean) =>
    new Map(
      buildEditions(false, showEditionLogos).map((item) => [
        item.value,
        !!item.logo,
      ]),
    );

  it('show logos from 2004 on, and always know their heart', () => {
    const logos = marks(true);

    expect(['2026', '2004', 'JESC-2024'].map((key) => logos.get(key))).toEqual([
      true,
      true,
      true,
    ]);
    expect(
      ['2003', '1974', '2027', 'JESC-2026', 'ASIA-2026'].map((key) =>
        logos.get(key),
      ),
    ).toEqual([false, false, false, false, false]);
    expect(buildEditions(false, true).every((item) => item.imageUrl)).toBe(
      true,
    );
  });

  it('are all hearts with the setting off', () => {
    expect([...marks(false).values()]).not.toContain(true);
  });
});
