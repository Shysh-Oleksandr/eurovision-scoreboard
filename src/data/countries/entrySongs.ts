import type { BaseCountry } from '@/models';

/**
 * An entry's artist and song ("Loreen", "Tattoo"), shown where the broadcast
 * shows them: the winner and the running order. They never touch votes,
 * odds or stats. Official editions carry them in their lineup files
 * (`artist`, `song`), imported by `yarn import:songs`.
 * See docs/entry-songs.md.
 */
export interface EntrySong {
  artist?: string;
  song?: string;
}

/** Keyed by country code; only entries with an artist or a song. */
export type EntrySongs = Record<string, EntrySong>;

/** The songs of the lineup file the countries store holds, and its year. */
export interface LineupSongs {
  year: string;
  songs: EntrySongs;
}

export const NO_LINEUP_SONGS: LineupSongs = { year: '', songs: {} };

export const ENTRY_SONG_TEXT_MAX = 100;

// Controls, the soft hyphen, zero-width characters and bidi marks: invisible
// in the UI, but they break matching and measuring (Greece 2020's title
// ends in a zero-width space in the source data).
const INVISIBLE =
  // eslint-disable-next-line no-control-regex -- stripping them is the point
  /[\u0000-\u0008\u000e-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2064]/g;

/**
 * One line of plain text: NFC, no invisible characters, single spaces and
 * no non-breaking ones (the 2026 theme's Gotham draws U+00A0 25em wide).
 * `scripts/import-entry-songs.mjs` cleans the same way; a test checks the
 * lineup files against this.
 */
export const cleanEntryText = (value: unknown): string => {
  if (typeof value !== 'string') return '';

  const text = value
    .normalize('NFC')
    .replace(INVISIBLE, '')
    .replace(/\s+/g, ' ')
    .trim();

  return Array.from(text).slice(0, ENTRY_SONG_TEXT_MAX).join('').trim();
};

/** The cleaned pair, or null when neither is left. */
export const normalizeEntrySong = (
  value: { artist?: unknown; song?: unknown } | null | undefined,
): EntrySong | null => {
  const artist = cleanEntryText(value?.artist);
  const song = cleanEntryText(value?.song);

  if (!artist && !song) return null;

  return { ...(artist ? { artist } : {}), ...(song ? { song } : {}) };
};

type LineupFileCountry = BaseCountry & { artist?: unknown; song?: unknown };

/**
 * A lineup file's countries without their songs, and the songs by code. The
 * songs stay out of `BaseCountry`: stages, voters and saved contests copy
 * countries around, and a song belongs to one edition.
 */
export const splitLineupSongs = (
  countries: LineupFileCountry[],
): { countries: BaseCountry[]; songs: EntrySongs } => {
  const songs: EntrySongs = {};
  const stripped = countries.map(({ artist, song, ...country }) => {
    const entry = normalizeEntrySong({ artist, song });

    if (entry) songs[country.code] = entry;

    return country;
  });

  return { countries: stripped, songs };
};

/**
 * The song a contest shows for an entry: the lineup's, while the contest is
 * still that edition's year. A contest moved to another year (Next year, the
 * year changed in Settings) has new songs, so it shows none; so does a
 * lineup from another year than the contest's, rather than wrong ones.
 */
export const entrySongFor = (
  lineup: LineupSongs,
  contestYear: string | undefined,
  code: string | undefined,
): EntrySong | undefined => {
  if (!code || !lineup.year || contestYear?.trim() !== lineup.year) {
    return undefined;
  }

  return lineup.songs[code];
};

/**
 * A contest's own artists and songs, by code: an entry replaces the
 * lineup's, `null` shows none where the lineup has one. Only entries that
 * differ from the lineup's (`diffContestSongs`), so a contest of an
 * official edition stores nothing until someone edits a song. Saved as the
 * snapshot's `setup.entrySongs`.
 */
export type ContestSongs = Record<string, EntrySong | null>;

/** More than any lineup; stops a pathological saved contest. */
export const CONTEST_SONGS_MAX = 300;
const CODE_MAX = 64;

const hasOwn = (record: object, key: string) =>
  Object.prototype.hasOwnProperty.call(record, key);

/** The song the contest shows for an entry: its own, else the lineup's (`entrySongFor`). */
export const effectiveEntrySong = (
  lineup: LineupSongs,
  contestSongs: ContestSongs,
  contestYear: string | undefined,
  code: string | undefined,
): EntrySong | undefined => {
  if (!code) return undefined;
  if (hasOwn(contestSongs, code)) return contestSongs[code] ?? undefined;

  return entrySongFor(lineup, contestYear, code);
};

export const sameEntrySong = (
  a: EntrySong | null | undefined,
  b: EntrySong | null | undefined,
): boolean =>
  (a?.artist ?? '') === (b?.artist ?? '') &&
  (a?.song ?? '') === (b?.song ?? '');

/** A contest's songs from a saved contest or storage, cleaned; anything else dropped. */
export const sanitizeContestSongs = (value: unknown): ContestSongs => {
  const out: ContestSongs = {};

  if (!value || typeof value !== 'object' || Array.isArray(value)) return out;

  for (const [code, raw] of Object.entries(value as Record<string, unknown>)) {
    if (Object.keys(out).length >= CONTEST_SONGS_MAX) break;
    if (!code || code.length > CODE_MAX) continue;
    if (raw === null) {
      out[code] = null;
    } else if (typeof raw === 'object' && !Array.isArray(raw)) {
      out[code] = normalizeEntrySong(raw as EntrySong);
    }
  }

  return out;
};

/**
 * What a contest stores for `wanted` (each entry's song as the editor
 * leaves it, `null` for none): only what differs from the lineup's.
 */
export const diffContestSongs = (
  wanted: Record<string, EntrySong | null>,
  lineup: LineupSongs,
  contestYear: string | undefined,
): ContestSongs => {
  const out: ContestSongs = {};

  Object.entries(wanted).forEach(([code, entry]) => {
    const next = entry ? normalizeEntrySong(entry) : null;
    const base = entrySongFor(lineup, contestYear, code) ?? null;

    if (!sameEntrySong(next, base)) out[code] = next;
  });

  return out;
};

/** Lowercase with accents dropped, for search: "kaarija" finds "Käärijä". */
export const foldForSearch = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** "Loreen – Tattoo", or whichever of the two is known. */
export const formatEntrySong = (entry: EntrySong): string =>
  [entry.artist, entry.song].filter(Boolean).join(' – ');
