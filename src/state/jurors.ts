import type { Juror, VotingCountry } from '@/models';

/*
 * Jurors (docs/jurors.md): voters that aren't countries, one list per
 * contest. Pure helpers; the store actions are in `contestJurors.ts`.
 */

export const JUROR_PREFIX = 'juror-';
export const MAX_JURORS = 30;
export const MAX_JUROR_NAME = 40;
export const MAX_JUROR_PICTURE = 500;

const JUROR_CODE = /^juror-(\d{1,3})$/;

export const isJurorCode = (
  code: string | null | undefined,
): code is Juror['code'] => !!code && JUROR_CODE.test(code);

const codeNumber = (code: string): number =>
  Number(JUROR_CODE.exec(code)?.[1] ?? 0);

/** The next free code: one above the highest the contest holds, so none is reused. */
export const nextJurorCode = (jurors: readonly Juror[]): Juror['code'] =>
  `${JUROR_PREFIX}${
    jurors.reduce((max, juror) => Math.max(max, codeNumber(juror.code)), 0) + 1
  }`;

/** A new juror named by `defaultName(n)` ("Juror 3", in the fan's language). */
export const makeJuror = (
  jurors: readonly Juror[],
  defaultName: (n: number) => string,
): Juror => {
  const code = nextJurorCode(jurors);

  return { code, name: defaultName(codeNumber(code)) };
};

const cleanName = (value: unknown): string =>
  typeof value === 'string'
    ? value.replace(/\s+/g, ' ').trim().slice(0, MAX_JUROR_NAME).trim()
    : '';

const cleanPicture = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const link = value.trim();

  if (!link || link.length > MAX_JUROR_PICTURE) return undefined;
  try {
    return new URL(link).protocol === 'https:' ? link : undefined;
  } catch {
    return undefined;
  }
};

/** A juror's name and picture as the store keeps them (`name` falls back to "Juror n"). */
export const normalizeJuror = (juror: Juror): Juror => {
  const name = cleanName(juror.name) || `Juror ${codeNumber(juror.code)}`;
  const picture = cleanPicture(juror.picture);

  return { code: juror.code, name, ...(picture ? { picture } : {}) };
};

/**
 * A saved list as the app can use it (the backend's rules: `contests/jurors.ts`):
 * valid unique codes, names trimmed to 40 (missing → "Juror n"), `https:`
 * pictures up to 500 characters, at most 30.
 */
export const cleanJurors = (raw: unknown): Juror[] => {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: Juror[] = [];

  for (const item of raw) {
    if (out.length >= MAX_JURORS) break;
    if (!item || typeof item !== 'object') continue;
    const { code, name, picture } = item as Record<string, unknown>;

    if (typeof code !== 'string' || !isJurorCode(code) || seen.has(code)) {
      continue;
    }
    seen.add(code);
    out.push(normalizeJuror({ code, name, picture } as Juror));
  }

  return out;
};

/** How a juror stands in a stage's voter list: its picture is its flag. */
export const jurorAsVoter = (juror: Juror): VotingCountry => ({
  code: juror.code,
  name: juror.name,
  ...(juror.picture ? { flag: juror.picture } : {}),
});

/** Name and flag by code for rebuilding voter lists: the countries, then the jurors. */
export const voterLookup = (
  countries: readonly { code: string; name: string; flag?: string }[],
  jurors: readonly Juror[],
): Map<string, { name: string; flag?: string }> => {
  const byCode = new Map<string, { name: string; flag?: string }>(
    countries.map((c) => [c.code, c]),
  );

  jurors.forEach((juror) => byCode.set(juror.code, jurorAsVoter(juror)));

  return byCode;
};

const WORD = /[\p{L}\p{N}]+/gu;

const firstChar = (word: string) => Array.from(word)[0] ?? '';

/**
 * The juror's badge text: the first letters of its first and last words,
 * a number whole ("Juror 1" → J1, "Ana Sánchez" → AS, "Zagreb jury" → ZJ,
 * "International juror 3" → I3); one word gives its first letter.
 */
export const jurorInitials = (name: string): string => {
  const words = name.match(WORD) ?? [];
  const [head] = words;
  const last = words[words.length - 1];

  if (head === undefined || last === undefined) return '?';
  const first = firstChar(head);

  if (words.length === 1) {
    return /^\d+$/.test(head) ? head.slice(0, 3) : first.toLocaleUpperCase();
  }
  const end = /^\d+$/.test(last) ? last.slice(0, 2) : firstChar(last);

  return `${first}${end}`.toLocaleUpperCase();
};

/**
 * Short codes for tables (the Breakdown, the votes matrix): each juror's
 * initials, made unique in the contest by a number ("AS", "AS2"), in list
 * order.
 */
export const jurorCodes = (jurors: readonly Juror[]): Map<string, string> => {
  const taken = new Set<string>();
  const out = new Map<string, string>();

  jurors.forEach((juror) => {
    const base = jurorInitials(juror.name);
    let code = base;

    for (let n = 2; taken.has(code); n += 1) code = `${base}${n}`;
    taken.add(code);
    out.set(juror.code, code);
  });

  return out;
};

/** Who a round's voters are, for "3rd of 8 jurors / voters / countries". */
export type VoterKind = 'countries' | 'jurors' | 'voters';

export const voterKindOf = (voters: readonly { code: string }[]): VoterKind => {
  const jurors = voters.filter((voter) => isJurorCode(voter.code)).length;

  if (jurors === 0) return 'countries';

  return jurors === voters.length ? 'jurors' : 'voters';
};
