import { readFileSync } from 'fs';
import path from 'path';

import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';

import en from '../../messages/en.json';

import {
  aiBlurb,
  buildCards,
  CardContext,
  headlineStats,
  shownLabelWhy,
  standardThemeName,
  visibleCards,
  YearTranslator,
} from './cards';
import type { YearFacts, YearRecap } from './types';
import {
  offeredRecapYear,
  profileRecapYears,
  recapYearForDate,
} from './window';

import { SUPPORTED_LOCALES } from '@/i18n/catalog';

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

const ctx: CardContext = {
  t,
  locale: 'en',
  countryName: (code) => NAMES[code],
};

const facts = (over: Partial<YearFacts> = {}): YearFacts => ({
  version: 1,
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
  edition: {
    contestType: 'esc',
    year: 2012,
    contests: 5,
    distinctEditions: 3,
    seriesShare: { esc: 1, jesc: 0, asia: 0 },
    oldShare: 0.5,
    currentShare: 0.2,
  },
  champion: { code: 'SE', wins: 4, distinctWinners: 5 },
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
  closestFinish: {
    contestId: 'c1',
    contestName: 'Malmö again',
    contestIsPublic: true,
    first: 'FR',
    second: 'UA',
    margin: 2,
  },
  look: {
    theme: { kind: 'standard', id: 'JESC-2021', contests: 6 },
    host: { code: 'SE', contests: 5 },
  },
  made: {
    themes: 2,
    customEntries: 0,
    designs: 1,
    seasons: 0,
    calendarEvents: 0,
  },
  community: { likesReceived: 14, followersGained: 0 },
  customNames: {},
  ...over,
});

const recap = (over: Partial<YearRecap> = {}): YearRecap => ({
  id: 'r1',
  factsHash: 'h1',
  year: 2026,
  tier: 'full',
  facts: facts(),
  label: { id: 'time-traveller', values: { percent: 60 } },
  ai: null,
  isPublic: false,
  moderated: false,
  frozen: false,
  computedAt: '2026-12-24T00:00:00Z',
  ...over,
});

describe('visibleCards', () => {
  it('shows nothing for tier none', () => {
    expect(visibleCards(facts({ tier: 'none' }))).toEqual([]);
  });

  it('shows every card with data, in order', () => {
    expect(visibleCards(facts())).toEqual([
      'numbers',
      'edition',
      'champion',
      'douze',
      'juryTelevote',
      'closestFinish',
      'look',
      'made',
      'community',
      'summary',
    ]);
  });

  it('drops cards without data and the look with one contest', () => {
    const f = facts({
      numbers: { ...facts().numbers, contestsMade: 1 },
      edition: null,
      douze: null,
      made: {
        themes: 0,
        customEntries: 0,
        designs: 0,
        seasons: 0,
        calendarEvents: 0,
      },
      community: { likesReceived: 0, followersGained: 0 },
    });

    expect(visibleCards(f)).toEqual([
      'numbers',
      'champion',
      'juryTelevote',
      'closestFinish',
      'summary',
    ]);
  });
});

describe('buildCards', () => {
  const text = (id: string, r = recap()) =>
    buildCards(r, ctx).find((c) => c.id === id)!;

  it('writes the numbers card', () => {
    expect(text('numbers')).toEqual({
      id: 'numbers',
      heading: 'Your year in numbers',
      lines: [
        '12 contests, 9 finished, and 20 stages run.',
        'Your busiest day was May 16, with 4 contests.',
        'May was your busiest month, with 7 contests.',
      ],
    });
  });

  it('writes the outcome cards about "your contests"', () => {
    expect(text('champion').lines).toEqual([
      'Your contests crowned Sweden 4 times.',
      '5 different countries won.',
    ]);
    expect(text('douze').lines).toEqual([
      'Italy got douze points 87 times in your contests.',
    ]);
    expect(text('closestFinish').lines).toEqual([
      'France beat Ukraine by 2 points in Malmö again.',
    ]);
    expect(text('juryTelevote').lines).toEqual([
      'Most of your finals were decided by juries and the televote.',
      "In 8 finals with both votes, the jury's favourite won 5 of them and the televote's favourite won 6.",
    ]);
  });

  it('names custom entries, private contests and the tie-break', () => {
    const r = recap({
      facts: facts({
        customNames: { CUS1: 'Atlantis' },
        closestFinish: {
          contestId: 'c1',
          contestName: null,
          contestIsPublic: false,
          first: 'CUS1',
          second: 'ZZZ',
          margin: 0,
        },
      }),
    });

    expect(text('closestFinish', r).lines).toEqual([
      'Atlantis and a custom entry finished level in a private contest, and the tie-break went to Atlantis.',
    ]);
  });

  it('writes the edition, look and made cards', () => {
    expect(text('edition').lines).toEqual([
      'You started from Eurovision 2012 5 times, out of 3 different editions.',
    ]);
    expect(text('look').lines).toEqual([
      'Favourite theme: Junior Eurovision 2021, in 6 contests.',
      'Favourite host: Sweden, 5 contests.',
    ]);
    expect(text('made').lines).toEqual(['You made 2 themes and 1 design.']);
  });

  it('adds the capped note to the decoded cards', () => {
    const r = recap({
      facts: facts({ decoded: { contests: 500, capped: true } }),
    });

    expect(text('douze', r).lines[1]).toBe('From your last 500 contests.');
  });

  it('puts the label why on the summary', () => {
    expect(text('summary')).toEqual({
      id: 'summary',
      heading: 'Your label',
      lines: [
        '60% of your contests started from an edition at least ten years old.',
      ],
    });
  });
});

describe('AI text', () => {
  const ai = {
    locale: 'en',
    factsHash: 'h',
    model: 'claude-haiku-5-5',
    labelWhy: 'Old songs, new scores.',
    blurbs: { champion: 'Sweden, again and again.' },
    generatedAt: '2026-12-24T00:00:00Z',
  };

  it('shows only in its own language and never when moderated', () => {
    expect(aiBlurb(recap({ ai }), 'champion', 'en')).toBe(
      'Sweden, again and again.',
    );
    expect(aiBlurb(recap({ ai }), 'champion', 'de')).toBeNull();
    expect(
      aiBlurb(recap({ ai, moderated: true }), 'champion', 'en'),
    ).toBeNull();
    expect(aiBlurb(recap({ ai }), 'douze', 'en')).toBeNull();
    expect(shownLabelWhy(recap({ ai }), t, 'en')).toBe(
      'Old songs, new scores.',
    );
    expect(shownLabelWhy(recap({ ai }), t, 'pl')).toBe(
      '60% of your contests started from an edition at least ten years old.',
    );
  });
});

describe('headlineStats', () => {
  it('gives up to four numbers', () => {
    expect(headlineStats(recap(), ctx)).toEqual([
      '12 contests',
      'Your contests crowned Sweden 4 times.',
      'Italy got douze points 87 times in your contests.',
      'Favourite edition: Eurovision 2012',
    ]);
  });
});

describe('standardThemeName', () => {
  it('reads the series from the id', () => {
    expect(standardThemeName('2026')).toBe('Eurovision 2026');
    expect(standardThemeName('ASIA-2026')).toBe('Eurovision Asia 2026');
    expect(standardThemeName('odd')).toBe('odd');
  });
});

describe('window', () => {
  it('offers December and January', () => {
    expect(recapYearForDate(new Date('2026-11-30T23:00:00Z'))).toBeNull();
    expect(recapYearForDate(new Date('2026-12-01T00:00:00Z'))).toBe(2026);
    expect(recapYearForDate(new Date('2027-01-31T23:00:00Z'))).toBe(2026);
    expect(recapYearForDate(new Date('2027-02-01T00:00:00Z'))).toBeNull();
  });

  it('keeps last year in Profile after the window, built or not', () => {
    // March 2027: the card is gone, Profile still offers 2026.
    expect(profileRecapYears(new Date('2027-03-01T00:00:00Z'), [])).toEqual([
      2026,
    ]);
    // December 2027: this year on offer, 2026 kept.
    expect(profileRecapYears(new Date('2027-12-05T00:00:00Z'), [2026])).toEqual(
      [2027, 2026],
    );
    // A built older year stays; nothing before 2026.
    expect(profileRecapYears(new Date('2029-06-01T00:00:00Z'), [2026])).toEqual(
      [2028, 2026],
    );
    expect(profileRecapYears(new Date('2026-12-05T00:00:00Z'), [])).toEqual([
      2026,
    ]);
  });

  it('never offers a year before the first', () => {
    expect(offeredRecapYear(new Date('2026-01-10T00:00:00Z'))).toBeNull();
    expect(
      offeredRecapYear(new Date('2026-06-01T00:00:00Z'), '?yourYear=preview'),
    ).toBe(2026);
  });
});

describe('yourYear messages', () => {
  const messagesDir = path.join(__dirname, '..', '..', 'messages');
  const strings = (value: unknown): string[] =>
    typeof value === 'string'
      ? [value]
      : Object.values(value as object).flatMap(strings);

  it.each(SUPPORTED_LOCALES)(
    '%s never says "you voted" or "you gave"',
    (locale) => {
      const messages = JSON.parse(
        readFileSync(path.join(messagesDir, `${locale}.json`), 'utf8'),
      );
      const all = strings(messages.yourYear ?? {});

      for (const text of all) {
        expect(text).not.toMatch(/\byou (voted|gave)\b/i);
        expect(text).not.toContain('\u00a0');
      }
    },
  );

  it('has every label in English', () => {
    expect(Object.keys(en.yourYear.labels).sort()).toEqual(
      [
        'edition-hopper',
        'far-horizons',
        'jury-room',
        'junior-at-heart',
        'marathon-host',
        'regular',
        'right-on-time',
        'season-planner',
        'super-fan',
        'televote-romantic',
        'time-traveller',
        'workshop',
      ].sort(),
    );
  });
});

describe('every locale', () => {
  const messagesDir = path.join(__dirname, '..', '..', 'messages');

  it.each(SUPPORTED_LOCALES)('%s writes every card', (locale) => {
    const messages = JSON.parse(
      readFileSync(path.join(messagesDir, `${locale}.json`), 'utf8'),
    );
    const tl = createTranslator({
      locale,
      messages,
      namespace: 'yourYear',
    }) as unknown as YearTranslator;
    const cards = buildCards(recap(), { ...ctx, t: tl, locale });

    expect(cards).toHaveLength(10);
    for (const card of cards) {
      for (const text of [card.heading, ...card.lines]) {
        expect(text).not.toMatch(/[{}]/);
        expect(text.trim()).not.toBe('');
      }
    }
  });

  it('names the month in the nominative', () => {
    const messages = JSON.parse(
      readFileSync(path.join(messagesDir, 'gr.json'), 'utf8'),
    );
    const tl = createTranslator({
      locale: 'gr',
      messages,
      namespace: 'yourYear',
    }) as unknown as YearTranslator;
    const [numbers] = buildCards(recap(), { ...ctx, t: tl, locale: 'gr' });

    expect(numbers.lines.join(' ')).toContain('Μάιος');
  });
});
