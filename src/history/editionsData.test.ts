import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  EditionFile,
  EditionsIndex,
  EditionsVotes,
  entryIdOfSegment,
  entrySegmentOf,
} from './editionsData';

import type { EditionHistory } from '@/data/history/editionHistory';
import type { TriviaData } from '@/trivia/triviaIndex';

/*
 * History's files (public/data/editions/, `yarn import:editions`) against
 * themselves, the history files and the trivia file: three imports of the
 * same dataset have to agree.
 */

const publicDir = path.join(process.cwd(), 'public');
const readJson = <T>(...parts: string[]): T =>
  JSON.parse(fs.readFileSync(path.join(publicDir, ...parts), 'utf8')) as T;

const index = readJson<EditionsIndex>('data', 'editions', 'index.json');
const files = new Map(
  index.editions.map((edition) => [
    `${edition.series}-${edition.year}`,
    readJson<EditionFile>(
      'data',
      'editions',
      `${edition.series}-${edition.year}.json`,
    ),
  ]),
);
const fileOf = (series: string, year: number) => {
  const file = files.get(`${series}-${year}`);

  if (!file) throw new Error(`No file for ${series} ${year}`);

  return file;
};
const votes = readJson<EditionsVotes>('data', 'editions', 'votes.json');
const trivia = readJson<TriviaData>('data', 'trivia', 'esc-trivia.json');
const histories = fs
  .readdirSync(path.join(publicDir, 'data', 'history'))
  .filter((name) => /^esc-\d{4}\.json$/.test(name))
  .map((name) => readJson<EditionHistory>('data', 'history', name));

const flagExists = (code: string) =>
  fs.existsSync(path.join(publicDir, 'flags', `${code.toLowerCase()}.svg`));

describe('the editions index', () => {
  it('has every Eurovision from 1956 and every Junior from 2003', () => {
    const years = (series: string) =>
      index.editions.filter((e) => e.series === series).map((e) => e.year);
    const esc = years('esc');
    const jesc = years('jesc');

    expect(esc).toEqual(Array.from({ length: esc.length }, (_, i) => 1956 + i));
    expect(esc[esc.length - 1]).toBeGreaterThanOrEqual(2026);
    expect(jesc).toEqual(
      Array.from({ length: jesc.length }, (_, i) => 2003 + i),
    );
    expect(jesc[jesc.length - 1]).toBeGreaterThanOrEqual(2025);
  });

  it('marks 2020 cancelled and nothing else', () => {
    expect(
      index.editions
        .filter((e) => e.cancelled)
        .map((e) => `${e.series} ${e.year}`),
    ).toEqual(['esc 2020']);
  });

  it('agrees with each edition file', () => {
    for (const edition of index.editions) {
      const file = fileOf(edition.series, edition.year);
      const final = file.rounds.find((round) => round.stage === 'GF');

      expect(file.host, `${edition.series} ${edition.year}`).toBe(edition.host);
      expect(file.city).toBe(edition.city);
      expect(file.date).toBe(edition.date);
      expect(file.rounds.map((round) => round.stage)).toEqual(edition.stages);
      expect(edition.winners).toEqual(
        final?.results.filter((r) => r.place === 1).map((r) => r.id) ?? [],
      );
    }

    const entryIds = index.entries.map((e) => `${e.series} ${e.id}`);
    const fileIds = [...files.values()].flatMap((file) =>
      file.entries.map((e) => `${file.series} ${e.id}`),
    );

    expect(new Set(entryIds).size).toBe(entryIds.length);
    expect([...entryIds].sort()).toEqual([...fileIds].sort());
  });

  it('knows the odd editions', () => {
    const winners = (year: number) =>
      index.editions.find((e) => e.series === 'esc' && e.year === year)
        ?.winners;

    expect(winners(1969)).toEqual(
      expect.arrayContaining(['1969-ES', '1969-GB', '1969-NL', '1969-FR']),
    );
    expect(winners(1956)).toEqual(['1956-CH-2']);
    expect(
      index.editions.find((e) => e.series === 'esc' && e.year === 2023)
        ?.onBehalfOf,
    ).toBe('UA');

    const netherlands = index.entries.find(
      (e) => e.series === 'esc' && e.id === '2024-NL',
    );

    expect(netherlands).toMatchObject({ disqualified: true });
    expect(netherlands?.place).toBeUndefined();
    expect(
      fileOf('esc', 2024).rounds.find((round) => round.stage === 'GF')
        ?.disqualified,
    ).toEqual(['2024-NL']);
  });
});

describe("the index's shows and final points", () => {
  it('agree with each edition file', () => {
    for (const edition of index.editions) {
      const file = fileOf(edition.series, edition.year);

      expect(edition.shows, `${edition.series} ${edition.year}`).toEqual(
        file.rounds.map((round) => ({
          stage: round.stage,
          date: round.date,
          first: round.results.filter((r) => r.place === 1).map((r) => r.id),
        })),
      );
    }
    for (const entry of index.entries) {
      const final = fileOf(entry.series, entry.year).rounds.find(
        (round) => round.stage === 'GF',
      );

      expect(entry.points, `${entry.series} ${entry.id}`).toBe(
        final?.results.find((r) => r.id === entry.id)?.points,
      );
    }
  });
});

describe('votes.json', () => {
  it('has every Eurovision round with ballots and every ballot, as the edition files do', () => {
    const rounds: EditionsVotes['rounds'] = [];
    const ballots: EditionsVotes['ballots'] = [];

    for (const edition of index.editions) {
      const file = fileOf(edition.series, edition.year);
      const codeOf = new Map(file.entries.map((e) => [e.id, e.code]));

      for (const round of file.rounds) {
        const channels = Object.entries(round.ballots);

        if (!channels.length) continue;
        expect(file.series).toBe('esc');
        rounds.push([
          file.year,
          round.stage,
          round.results.map((r) => codeOf.get(r.id) ?? ''),
        ]);
        for (const [channel, byVoter] of channels) {
          for (const [voter, ballot] of Object.entries(byVoter ?? {})) {
            ballots.push([
              file.year,
              round.stage,
              channel as EditionsVotes['ballots'][number][2],
              voter,
              ballot,
            ]);
          }
        }
      }
    }

    expect(votes.rounds).toEqual(rounds);
    expect(votes.ballots).toEqual(ballots);
    expect(votes.rounds[0]).toEqual([1957, 'GF', expect.any(Array)]);
    expect(
      votes.rounds.filter(([year, stage]) => stage !== 'GF' && year < 2004),
    ).toEqual([]);
  });
});

describe('the edition files', () => {
  it('have a flag for every country, host and voter', () => {
    const codes = new Set<string>();

    for (const file of files.values()) {
      codes.add(file.host);
      if (file.onBehalfOf) codes.add(file.onBehalfOf);
      file.entries.forEach((entry) => codes.add(entry.code));
      for (const round of file.rounds) {
        for (const byVoter of Object.values(round.ballots)) {
          Object.keys(byVoter ?? {}).forEach((voter) => codes.add(voter));
        }
      }
    }

    expect([...codes].filter((code) => !flagExists(code))).toEqual([]);
  });

  it("add every entry's ballots up to its points", () => {
    for (const file of files.values()) {
      for (const round of file.rounds) {
        const where = `${file.series} ${file.year} ${round.stage}`;
        const codeOf = new Map(
          file.entries.map((entry) => [entry.id, entry.code]),
        );

        for (const [channel, byVoter] of Object.entries(round.ballots)) {
          for (const result of round.results) {
            const code = codeOf.get(result.id) ?? '';
            const sum = Object.values(byVoter ?? {}).reduce(
              (total, ballot) => total + (ballot[code] ?? 0),
              0,
            );
            const points =
              channel === 'total'
                ? result.points
                : result[channel as keyof typeof result];

            expect(sum, `${where} ${result.id} ${channel}`).toBe(points);
          }
        }
        for (const result of round.results) {
          if (!round.channels.length) continue;
          const parts = round.channels.reduce(
            (total, channel) => total + (result[channel] ?? 0),
            0,
          );

          expect(parts, `${where} ${result.id}`).toBe(result.points);
        }
      }
    }
  });

  // Six are only "multilingual" (Romania 2007's six languages): "Sung in
  // several languages".
  it('give every Eurovision song a language', () => {
    const without = [...files.values()]
      .filter((file) => file.series === 'esc')
      .flatMap((file) => file.entries)
      .filter(
        (entry) =>
          !entry.languages.length &&
          !entry.imaginaryLanguage &&
          !entry.otherLanguages,
      )
      .map((entry) => entry.id);

    expect(without).toEqual([]);
  });

  it('keep only the allowed fields', () => {
    const allowed = new Set([
      'id',
      'code',
      'artist',
      'song',
      'languages',
      'otherLanguages',
      'imaginaryLanguage',
      'video',
    ]);

    for (const file of files.values()) {
      for (const entry of file.entries) {
        expect(Object.keys(entry).filter((key) => !allowed.has(key))).toEqual(
          [],
        );
      }
    }
  });
});

describe('against the history files', () => {
  it('has the same places, points and ballots for 2004 on', () => {
    expect(histories.length).toBeGreaterThan(20);

    for (const history of histories) {
      const file = fileOf('esc', history.year);
      const codeOf = new Map(file.entries.map((e) => [e.id, e.code]));
      const finalists = new Set(
        file.rounds
          .find((round) => round.stage === 'GF')
          ?.results.map((r) => codeOf.get(r.id)),
      );

      for (const historyRound of history.rounds) {
        const where = `${history.year} ${historyRound.stage}`;
        const round = file.rounds.find((r) => r.stage === historyRound.stage);

        expect(round, where).toBeDefined();
        if (!round) continue;

        const mine = round.results.map((result) => ({
          code: codeOf.get(result.id),
          running: result.running,
          place: result.place,
          points: result.points,
          ...(result.jury !== undefined
            ? { jury: result.jury, televote: result.televote }
            : {}),
        }));
        const theirs = historyRound.entries.map((entry) => {
          const copy: Partial<typeof entry> = { ...entry };

          delete copy.qualified;

          return copy;
        });

        expect(mine, where).toEqual(theirs);

        for (const entry of historyRound.entries) {
          if (entry.qualified === undefined) continue;
          const disqualified = historyRound.disqualified.includes(entry.code);

          expect(
            finalists.has(entry.code) || disqualified,
            `${where} ${entry.code}`,
          ).toBe(entry.qualified);
        }

        const myChannels = Object.keys(round.ballots).sort();
        const theirChannels = Object.keys(historyRound.ballots).sort();

        if (myChannels.includes('total')) {
          expect(myChannels, where).toEqual(['total']);
          expect(theirChannels.length, where).toBe(1);
          expect(round.ballots.total).toEqual(
            Object.values(historyRound.ballots)[0],
          );
        } else {
          expect(myChannels, where).toEqual(theirChannels);
          expect(round.ballots.jury).toEqual(historyRound.ballots.jury);
          expect(round.ballots.televote).toEqual(historyRound.ballots.televote);
        }
      }
    }
  });
});

describe('against the trivia file', () => {
  it('has every Eurovision entry with the same results', () => {
    const escEntries = index.entries.filter((e) => e.series === 'esc');

    expect(escEntries.map((e) => e.id).sort()).toEqual(
      trivia.entries.map((e) => e.id).sort(),
    );

    for (const entry of trivia.entries) {
      const file = fileOf('esc', entry.year);
      const mine = file.entries.find((e) => e.id === entry.id);
      const resultIn = (stage: string) =>
        file.rounds
          .find((round) => round.stage === stage)
          ?.results.find((r) => r.id === entry.id);

      expect(mine?.artist, entry.id).toBe(entry.artist);
      expect(mine?.song, entry.id).toBe(entry.song);
      expect(resultIn('GF')?.place, entry.id).toBe(entry.final?.place);
      expect(resultIn('GF')?.points, entry.id).toBe(entry.final?.points);
      if (entry.semi) {
        expect(resultIn(entry.semi.stage)?.place, entry.id).toBe(
          entry.semi.place,
        );
        expect(resultIn(entry.semi.stage)?.points, entry.id).toBe(
          entry.semi.points,
        );
      }
      expect(
        index.entries.find((e) => e.series === 'esc' && e.id === entry.id)
          ?.disqualified ?? false,
        entry.id,
      ).toBe(entry.disqualified ?? false);
    }
  });
});

describe('entry URL segments', () => {
  it('round-trip', () => {
    for (const id of ['2024-CH', '1956-CH-2', '2018-GB-WLS']) {
      const year = Number(id.slice(0, 4));

      expect(entryIdOfSegment(year, entrySegmentOf(id))).toBe(id);
    }
    expect(entrySegmentOf('1956-CH-2')).toBe('ch-2');
  });
});
