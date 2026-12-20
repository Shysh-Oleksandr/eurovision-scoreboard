import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { mergeProgress } from '../daily/progress';
import { TriviaData, indexTriviaData } from '../triviaIndex';

import {
  ROW_CLUE_ORDER,
  boardProgressOf,
  boardRows,
  boardYears,
  nextOpenRow,
  rowCandidates,
  rowCluesFor,
  rowGameState,
} from './board';

const data = JSON.parse(
  fs.readFileSync(
    path.join(process.cwd(), 'public', 'data', 'trivia', 'esc-trivia.json'),
    'utf8',
  ),
) as TriviaData;
const index = indexTriviaData(data);
const rows2013 = boardRows(index, 2013);

describe('the boards', () => {
  it('cover every final since 1975, newest first, without 2020', () => {
    const years = boardYears(index).map((edition) => edition.year);

    expect(years[0]).toBe(2026);
    expect(years[years.length - 1]).toBe(1975);
    expect(years).not.toContain(2020);
    expect(years).toHaveLength(51);
  });

  it('hold a final by place, every finalist once', () => {
    expect(rows2013).toHaveLength(26);
    expect(rows2013[0].id).toBe('2013-DK');
    expect(rows2013.map((e) => e.final?.place)).toEqual(
      Array.from({ length: 26 }, (_, i) => i + 1),
    );
  });

  it('keep shared places in running order (before 2008)', () => {
    const fifths = boardRows(index, 2004).filter((e) => e.final?.place === 5);

    expect(fifths).toHaveLength(2);
    expect(fifths[0].final!.running).toBeLessThan(fifths[1].final!.running);
  });

  it('give a row its six clues, the region first and the song last', () => {
    const clues = rowCluesFor(index, rows2013[0]);

    expect(clues.map((c) => c.kind)).toEqual(ROW_CLUE_ORDER);
    expect(clues[0]).toEqual({ kind: 'region', region: 'nordics' });
    expect(clues[1]).toEqual({ kind: 'running', running: 18, slots: 26 });
    expect(clues[5]).toEqual({ kind: 'song', song: 'Only Teardrops' });
  });
});

describe('a board row', () => {
  it('can be any country not placed yet nor guessed for it', () => {
    const results = { '2013-DK': 12, '2013-AZ': 0 };
    const ids = rowCandidates(rows2013, results, ['2013-UA', null]).map(
      (e) => e.id,
    );

    expect(ids).toHaveLength(23);
    expect(ids).not.toContain('2013-DK');
    expect(ids).not.toContain('2013-AZ');
    expect(ids).not.toContain('2013-UA');
  });

  it('plays by the daily rules', () => {
    const [, entry] = rows2013;

    expect(rowGameState(entry, ['2013-DK', entry.id]).points).toBe(10);
    expect(
      rowGameState(entry, [null, null, null, null, null, null]).points,
    ).toBe(0);
  });

  it('moves on to the next open row, round to the top', () => {
    const results = { '2013-DK': 12, [rows2013[1].id]: 8 };

    expect(nextOpenRow(rows2013, results)?.id).toBe(rows2013[2].id);
    expect(nextOpenRow(rows2013, results, rows2013[25].id)?.id).toBe(
      rows2013[2].id,
    );
    const all = Object.fromEntries(rows2013.map((e) => [e.id, 5]));

    expect(nextOpenRow(rows2013, all)).toBeUndefined();
  });
});

describe("a board's progress", () => {
  it('counts rows done, found and the points', () => {
    const results = { '2013-DK': 12, [rows2013[1].id]: 0, [rows2013[2].id]: 7 };

    expect(boardProgressOf(rows2013, results)).toEqual({
      done: 3,
      found: 2,
      rows: 26,
      points: 19,
      best: 312,
      complete: false,
    });
  });

  it('is complete when every row is done', () => {
    const all = Object.fromEntries(rows2013.map((e) => [e.id, 5]));

    expect(boardProgressOf(rows2013, all).complete).toBe(true);
  });

  it('merges across devices, keeping the better result', () => {
    const merged = mergeProgress(
      { results: {}, boards: { '2013-DK': 5, '2013-NO': 0 } },
      { results: {}, boards: { '2013-DK': 12, '2013-SE': 7 } },
    );

    expect(merged.boards).toEqual({
      '2013-DK': 12,
      '2013-NO': 0,
      '2013-SE': 7,
    });
  });
});
