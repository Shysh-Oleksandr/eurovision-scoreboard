import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';

import en from '../../messages/en.json';

import { buildCalls } from './calls';
import type { CardContext, YearTranslator } from './cards';
import type { YearRecap } from './types';

const t = createTranslator({
  locale: 'en',
  messages: en,
  namespace: 'yourYear',
}) as unknown as YearTranslator;

const NAMES: Record<string, string> = {
  SE: 'Sweden',
  IT: 'Italy',
  FR: 'France',
  UA: 'Ukraine',
};
const ctx: CardContext = { t, locale: 'en', countryName: (c) => NAMES[c] };
const extras = {
  juryName: 'Jury',
  televoteName: 'Televote',
  stageImage: '/bg.webp',
};

const recap: YearRecap = {
  id: 'r1',
  factsHash: 'h1',
  year: 2026,
  tier: 'full',
  facts: {
    version: 2,
    year: 2026,
    tier: 'full',
    numbers: {
      contestsMade: 12,
      contestsFinished: 9,
      stagesRun: 20,
      nationalFinals: 0,
      busiestDay: { date: '2026-05-16', contests: 4 },
      busiestMonth: { month: 5, contests: 7 },
    },
    decoded: { contests: 12, capped: false },
    edition: null,
    champion: {
      code: 'SE',
      wins: 4,
      distinctWinners: 3,
      winners: ['SE', 'IT', 'FR'],
    },
    douze: { code: 'IT', count: 87, allTwelve: true },
    juryTelevote: {
      modeCounts: {
        JURY_AND_TELEVOTE: 8,
        JURY_ONLY: 1,
        TELEVOTE_ONLY: 0,
        COMBINED: 0,
      },
      usualMode: 'JURY_AND_TELEVOTE',
      finals: 9,
      splitFinals: 8,
      juryWinnerWon: 5,
      televoteWinnerWon: 6,
    },
    closestFinish: null,
    look: { theme: null, host: null },
    made: {
      themes: 2,
      customEntries: 0,
      designs: 1,
      seasons: 0,
      calendarEvents: 0,
    },
    community: { likesReceived: 14, followersGained: 0 },
    customNames: {},
  },
  label: { id: 'regular', values: { contests: 12 } },
  ai: null,
  isPublic: false,
  moderated: false,
  frozen: false,
  computedAt: '2026-12-24T00:00:00Z',
};

const calls = buildCalls(recap, ctx, extras);
const byId = (id: string) => calls.find((c) => c.id === id)!;

describe('buildCalls', () => {
  it('gives every call at most one line', () => {
    for (const call of calls) expect(call.lines.length).toBeLessThanOrEqual(1);
  });

  it('names every number it shows', () => {
    expect(byId('numbers')).toMatchObject({
      picture: { kind: 'points', value: 12 },
      title: '12 contests',
      lines: ['Your busiest day was May 16, with 4 contests.'],
    });
    expect(byId('juryTelevote')).toMatchObject({
      picture: {
        kind: 'versus',
        sides: [
          { label: 'Jury', value: 5 },
          { label: 'Televote', value: 6 },
        ],
      },
      title: 'Jury or televote',
    });
    expect(byId('made')).toMatchObject({
      picture: { kind: 'points', value: 3 },
      title: '2 themes and 1 design',
    });
  });

  it('shows the champion full-bleed and the finale on the stage', () => {
    expect(byId('champion').picture).toEqual({
      kind: 'flag',
      code: 'SE',
      name: 'Sweden',
    });
    expect(byId('summary')).toMatchObject({
      picture: { kind: 'douze', src: '/bg.webp' },
      title: 'The regular',
      caption: 'And our 12 points go to…',
      captionFirst: true,
      isLabel: true,
    });
  });

  it('gives every call a caption, so the caption bar keeps its height', () => {
    for (const call of calls) expect(call.caption).not.toBe('');
    expect(byId('juryTelevote').caption).toBe('8 finals');
  });
});

describe("custom entries' flags", () => {
  const facts = {
    ...recap.facts,
    champion: { code: 'custom-1', wins: 2, distinctWinners: 2 },
    douze: { code: 'SE', count: 4, allTwelve: true },
    closestFinish: {
      contestId: 'c',
      contestName: 'C',
      contestIsPublic: true,
      first: 'custom-1',
      second: 'custom-2',
      margin: 1,
    },
    customNames: { 'custom-1': 'Ontario', 'custom-2': 'Michigan' },
    customFlags: { 'custom-1': 'https://cdn/ontario.png' },
  };
  const picture = (id: string) =>
    buildCalls({ ...recap, facts }, ctx, extras).find((c) => c.id === id)
      ?.picture;

  it('draws the flag the facts carry, and the code alone without one', () => {
    expect(picture('champion')).toEqual({
      kind: 'flag',
      code: 'custom-1',
      name: 'Ontario',
      flag: 'https://cdn/ontario.png',
    });
    expect(picture('douze')).toEqual({
      kind: 'flag',
      code: 'SE',
      name: 'Sweden',
    });
    expect(picture('closestFinish')).toEqual({
      kind: 'pair',
      first: {
        code: 'custom-1',
        name: 'Ontario',
        flag: 'https://cdn/ontario.png',
      },
      second: { code: 'custom-2', name: 'Michigan' },
    });
  });
});
