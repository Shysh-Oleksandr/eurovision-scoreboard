import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { REGION_BY_CODE, TRIVIA_REGIONS, regionMembers } from './regions';
import {
  TriviaData,
  TriviaEntry,
  TriviaTopMarks,
  finalistsOf,
  indexTriviaData,
  slotsOf,
  winnersOf,
} from './triviaIndex';

import { cleanEntryText } from '@/data/countries/entrySongs';
import type { EditionHistory } from '@/data/history/editionHistory';

/*
 * The trivia file (public/data/trivia/esc-trivia.json, `yarn import:trivia`)
 * against itself, the history files and the lineups: a question made from it
 * is only as right as these checks.
 */

const publicDir = path.join(process.cwd(), 'public');
const readJson = <T>(...parts: string[]): T =>
  JSON.parse(fs.readFileSync(path.join(publicDir, ...parts), 'utf8')) as T;

const data = readJson<TriviaData>('data', 'trivia', 'esc-trivia.json');
const index = indexTriviaData(data);
const played = data.years.filter((edition) => !edition.cancelled);

const histories: EditionHistory[] = fs
  .readdirSync(path.join(publicDir, 'data', 'history'))
  .filter((name) => /^esc-\d{4}\.json$/.test(name))
  .map((name) => readJson<EditionHistory>('data', 'history', name));

const entry = (year: number, code: string): TriviaEntry => {
  const found = index.byId.get(`${year}-${code}`);

  if (!found) throw new Error(`No trivia entry ${year}-${code}`);

  return found;
};

const giversOf = (top: TriviaTopMarks | undefined) => [
  ...(top?.from ?? []),
  ...(top?.jury ?? []),
  ...(top?.televote ?? []),
];

describe('the trivia data', () => {
  it('has every edition from 1956 to 2026, 2020 cancelled', () => {
    expect(data.years.map((edition) => edition.year)).toEqual(
      Array.from({ length: 71 }, (_, i) => 1956 + i),
    );
    expect(data.years.filter((e) => e.cancelled).map((e) => e.year)).toEqual([
      2020,
    ]);
    played.forEach((edition) => {
      expect(edition.date, String(edition.year)).toMatch(
        new RegExp(`^${edition.year}-\\d{2}-\\d{2}$`),
      );
      expect(
        edition.rounds?.[edition.rounds.length - 1]?.stage,
        String(edition.year),
      ).toBe('GF');
    });
  });

  it('gives every entry a unique id from its year and country', () => {
    expect(index.byId.size).toBe(data.entries.length);
    data.entries.forEach(({ id, year, code }) => {
      expect(id).toMatch(new RegExp(`^${year}-${code}(-2)?$`));
      expect(index.editions.has(year), id).toBe(true);
    });
    // Only 1956 had two songs per country.
    const seconds = data.entries.filter(({ id }) => id.endsWith('-2'));

    expect(new Set(seconds.map((e) => e.year))).toEqual(new Set([1956]));
    expect(seconds).toHaveLength(7);
  });

  it('knows every country: a region and a flag for each entrant and voter', () => {
    const entrants = new Set(data.entries.map((e) => e.code));
    const voters = new Set(data.entries.flatMap((e) => giversOf(e.final?.top)));
    const hosts = new Set(
      data.years.flatMap((e) => [e.host, e.onBehalfOf ?? e.host]),
    );

    entrants.forEach((code) =>
      expect(REGION_BY_CODE[code], code).toBeDefined(),
    );
    [...entrants, ...voters, ...hosts].forEach((code) => {
      expect(
        fs.existsSync(
          path.join(publicDir, 'flags', `${code.toLowerCase()}.svg`),
        ),
        code,
      ).toBe(true);
    });
    // And the map lists no country that never sang.
    TRIVIA_REGIONS.forEach((region) =>
      regionMembers(region).forEach((code) =>
        expect(entrants.has(code), `${region} ${code}`).toBe(true),
      ),
    );
  });

  it('keeps the text clean', () => {
    data.entries.forEach((e) => {
      expect(cleanEntryText(e.artist), e.id).toBe(e.artist);
      expect(cleanEntryText(e.song), e.id).toBe(e.song);
      expect(e.artist.length && e.song.length, e.id).toBeTruthy();
    });
    data.years.forEach((e) => {
      expect(cleanEntryText(e.city), String(e.year)).toBe(e.city);
      if (e.slogan) {
        expect(cleanEntryText(e.slogan), String(e.year)).toBe(e.slogan);
      }
    });
    expect(index.editions.get(2002)?.city).toBe('Tallinn');
  });

  it.each(played.map((edition) => [edition.year]))(
    '%i: one winner, places follow the points, slots in range',
    (year) => {
      const edition = index.editions.get(year)!;
      const winners = winnersOf(index, year);

      expect(winners.map((e) => e.code).sort()).toEqual(
        year === 1969 ? ['ES', 'FR', 'GB', 'NL'] : [winners[0]?.code],
      );

      const finalists = finalistsOf(index, year);

      finalists.forEach((e, i) => {
        const previous = finalists[i - 1];

        if (
          e.final?.points !== undefined &&
          previous?.final?.points !== undefined
        ) {
          expect(previous.final.points, e.id).toBeGreaterThanOrEqual(
            e.final.points,
          );
        }
        expect(e.final?.running, e.id).toBeLessThanOrEqual(
          slotsOf(edition, 'GF')!,
        );
      });
      expect(new Set(finalists.map((e) => e.final?.running)).size).toBe(
        finalists.length,
      );
    },
  );

  it('has only top marks a final ballot could give', () => {
    data.entries.forEach((e) => {
      const top = e.final?.top;

      if (!top) return;
      expect(giversOf(top).length, e.id).toBeGreaterThan(0);
      expect(giversOf(top), e.id).not.toContain(e.code);
      if (e.year >= 1975) expect(top.points, e.id).toBeLessThanOrEqual(12);
      if (e.year >= 2016) expect(top.from, e.id).toBeUndefined();
    });
  });

  it('marks 2024 for the Netherlands: qualified, then disqualified', () => {
    const nl = entry(2024, 'NL');

    expect(nl.semi?.qualified).toBe(true);
    expect(nl.disqualified).toBe(true);
    expect(nl.final).toBeUndefined();
  });

  it('knows 2023 was hosted for Ukraine', () => {
    expect(index.editions.get(2023)).toMatchObject({
      host: 'GB',
      onBehalfOf: 'UA',
      city: 'Liverpool',
    });
  });
});

describe('the trivia data against the history files (2004 on)', () => {
  it('covers every history year', () => {
    expect(histories.length).toBeGreaterThan(20);
  });

  it.each(histories.map((history) => [history.year, history]))(
    '%i: same slots, places, points, qualifiers and top marks',
    (year, history) => {
      history.rounds.forEach((round) => {
        round.entries.forEach((h) => {
          const e = entry(year, h.code);
          const result = round.stage === 'GF' ? e.final : e.semi;

          expect(result, `${year} ${round.stage} ${h.code}`).toMatchObject({
            running: h.running,
            place: h.place,
            points: h.points,
            ...(h.jury !== undefined
              ? { jury: h.jury, televote: h.televote }
              : {}),
          });
          if (round.stage !== 'GF') {
            expect(e.semi?.stage).toBe(round.stage);
            expect(e.semi?.qualified, `${year} ${h.code}`).toBe(h.qualified);
          }
        });

        if (round.stage !== 'GF') return;

        // Top marks from the history ballots: the best score any channel
        // gave each entry, and who gave it.
        round.entries.forEach((h) => {
          const scores = Object.entries(round.ballots).flatMap(
            ([channel, byVoter]) =>
              Object.entries(byVoter ?? {}).map(([voter, ballot]) => ({
                channel,
                voter,
                points: ballot[h.code] ?? 0,
              })),
          );
          const best = Math.max(0, ...scores.map((s) => s.points));
          const top = entry(year, h.code).final?.top;

          if (!best) {
            expect(top, `${year} ${h.code}`).toBeUndefined();

            return;
          }
          expect(top?.points, `${year} ${h.code}`).toBe(best);
          expect(giversOf(top).sort(), `${year} ${h.code}`).toEqual(
            scores
              .filter((s) => s.points === best)
              .map((s) => s.voter)
              .sort(),
          );
        });
      });
    },
  );
});

describe('the trivia data against the lineups (2004 on)', () => {
  const lineupYears = fs
    .readdirSync(path.join(publicDir, 'data', 'countries'))
    .map((name) => /^countries-(\d{4})\.json$/.exec(name)?.[1])
    .filter((year): year is string => !!year)
    .map(Number)
    .filter((year) => index.byYear.has(year));

  it.each(lineupYears.map((year) => [year]))(
    '%i: the same artists and songs',
    (year) => {
      const raw = readJson<
        { countries: { code: string; artist?: string; song?: string }[] } | []
      >('data', 'countries', `countries-${year}.json`);
      const lineup = Array.isArray(raw) ? raw : raw.countries;

      lineup.forEach((country) => {
        const e = index.byId.get(`${year}-${country.code}`);

        if (!e || !country.artist) return;
        expect({ artist: e.artist, song: e.song }, e.id).toEqual({
          artist: country.artist,
          song: country.song,
        });
      });
    },
  );
});
