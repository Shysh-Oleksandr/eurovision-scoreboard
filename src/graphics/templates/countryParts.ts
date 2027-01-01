import {
  CountryParts,
  Design,
  DesignCanvas,
  FlagElement,
  ImageElement,
  LeafElement,
  OneCountryParts,
  SlotCountryParts,
  TextElement,
  walkElements,
} from '../model/design';
import { findElement, mapElements } from '../model/elements';

import {
  countryOfNumberedText,
  countryOfText,
  findNameIn,
  OwnName,
  tokenize,
} from './countryNames';
import { leadText, pictureWords, placeText } from './own/words';

import { ALL_COUNTRIES } from '@/data/countries/common-countries';
import { getHostingLogoCountry } from '@/theme/hosting';

/**
 * The Country field (docs/graphics-studio.md §9): which elements of a design
 * belong to one entry, and what they become when another country is picked.
 * Everything here is worked out when a design opens and nothing is written
 * back, so a published design keeps looking as its maker saved it.
 */

/** The entry a fan picked. */
export interface FillEntry {
  code: string;
  name: string;
  /** A custom entry's own picture, or the contest's own flag for a country. */
  flag?: string;
  /**
   * The code its flag is drawn by, when that isn't `code`: a contest can give
   * a country another one's flag, or a picture (which a flag element only
   * draws for codes that aren't built in).
   */
  flagCode?: string;
  artist?: string;
  song?: string;
  /** Its place in the running order. */
  number?: number;
  points?: number;
  /**
   * How it did in the final, once that's over; null for everyone who wasn't
   * in it. Absent: there's no result yet.
   */
  final?: FinalResult | null;
}

export interface FinalResult {
  /** On the board, which has nobody share one. */
  place: number;
  points: number;
  /** The winner's, unless someone has as many points. */
  lead?: { points: number; over: string };
}

export const SLOTS_AS_LIST = 8;

const BUILT_IN = new Map(ALL_COUNTRIES.map((c) => [c.code, c.name]));

/** Elements whose rows are countries: such a design isn't about one of them. */
const BOARD_TYPES = new Set(['scoreboard', 'participants', 'draw', 'stats']);

/* ------------------------------------------------------------------ */
/* Texts                                                               */
/* ------------------------------------------------------------------ */

const MONTHS = new RegExp(
  `(?:^|[^\\p{L}])(?:${[
    'jan',
    'feb',
    'mar',
    'apr',
    'may',
    'jun',
    'jul',
    'aug',
    'sep',
    'oct',
    'nov',
    'dec',
    'ene',
    'abr',
    'ago',
    'dic',
    'mai',
    'okt',
    'dez',
    'янв',
    'фев',
    'мар',
    'апр',
    'мая',
    'июн',
    'июл',
    'авг',
    'сен',
    'окт',
    'ноя',
    'дек',
    'січ',
    'лют',
    'бер',
    'кві',
    'тра',
    'чер',
    'лип',
    'сер',
    'вер',
    'жов',
    'лис',
    'гру',
  ].join('|')})\\p{L}*`,
  'iu',
);

/** "31 December - 3 January", "18-20 May": a month beside a number. */
const isDate = (text: string) => /\d/.test(text) && MONTHS.test(text);

const PAIR = /^(\s*)(\S.*?)(\s+[-–—]\s+)(\S.*?)(\s*)$/u;
const QUOTED = /^(["'“”„«‘‚]+)(.*?)(["'“”»’]+)$/u;

/** "Artist – Song" on one line, or null. */
export const readPair = (text: string) => {
  if (/\n/.test(text.trim())) return null;
  const match = PAIR.exec(text);

  if (!match) return null;
  const [, before, artist, dash, song, after] = match;
  const letters = /\p{L}/u;

  // A range of numbers, a score.
  if (!letters.test(artist) || !letters.test(song)) return null;
  if (isDate(text)) return null;

  return { before, artist, dash, song, after };
};

const NUMBER = /^\s*\d{1,2}\s*$/;
const POINTS = /(\d+)(\s+points?(?!\p{L}))/giu;

const isNumber = (text: string) => NUMBER.test(text);
const isPoints = (text: string) =>
  Array.from(text.matchAll(POINTS)).length === 1;

/* ------------------------------------------------------------------ */
/* Pictures                                                            */
/* ------------------------------------------------------------------ */

const decode = (src: string) => {
  try {
    return decodeURIComponent(src);
  } catch {
    return src;
  }
};

/**
 * The country of a heart that is a picture, by its file's name: the app's own
 * hearts, and Wikimedia's ("Eurovision_2026_white_heart_-_Spain.svg"), which
 * fans link to. Null for anything else.
 */
export const heartFileCountry = (src: string): string | null => {
  const url = decode(src);
  const own = getHostingLogoCountry(url);

  if (own) return own;
  const commons =
    /Eurovision_(?:Song_Contest_|2026_)?(?:white_)?heart_(?:-_)?([^/?#]+?)(?:_white)?(?:_\([^)]*\))*\.(?:svg|png|webp)/iu.exec(
      url,
    );

  return commons ? countryOfText(commons[1].replace(/_/g, ' ')) : null;
};

/* ------------------------------------------------------------------ */
/* Recognition                                                         */
/* ------------------------------------------------------------------ */

const leavesOf = (design: Design): LeafElement[] => {
  const leaves: LeafElement[] = [];

  walkElements(design.elements, (el) => {
    if (el.type !== 'stack' && !el.hidden) leaves.push(el);
  });

  return leaves;
};

interface Box {
  x: number;
  y: number;
  w?: number;
  h?: number;
}

const centre = (b: Box) => ({
  x: b.x + (b.w ?? 0) / 2,
  y: b.y + (b.h ?? 0) / 2,
});

/** Top to bottom, left to right: a row is what overlaps its first by half. */
export function inReadingOrder<T extends Box>(items: readonly T[]): T[] {
  const byTop = [...items].sort((a, b) => centre(a).y - centre(b).y);
  const rows: T[][] = [];

  byTop.forEach((item) => {
    const row = rows[rows.length - 1];
    const first = row?.[0];

    if (
      first &&
      centre(item).y - centre(first).y < Math.max(first.h ?? 0, 8) / 2
    ) {
      row.push(item);
    } else {
      rows.push([item]);
    }
  });

  return rows.flatMap((row) => row.sort((a, b) => centre(a).x - centre(b).x));
}

const homeOf = (
  code: string,
  own: readonly OwnName[],
  text?: string,
): { code: string; name: string } => ({
  code,
  name:
    own.find((o) => o.code === code)?.name ??
    BUILT_IN.get(code) ??
    text?.trim() ??
    code,
});

export const isBackdrop = (el: ImageElement, canvas: DesignCanvas): boolean =>
  (el.w ?? canvas.width) * (el.h ?? canvas.height) >
  (canvas.width * canvas.height) / 2;

function oneCountry(
  canvas: DesignCanvas,
  leaves: LeafElement[],
  flags: FlagElement[],
  own: readonly OwnName[],
): OneCountryParts | null {
  const texts = leaves.filter((el): el is TextElement => el.type === 'text');
  const images = leaves.filter((el): el is ImageElement => el.type === 'image');
  const named = texts
    .map((el) => ({ el, code: countryOfText(el.text, own) }))
    .filter((n): n is { el: TextElement; code: string } => !!n.code);
  let code: string;
  let picture: string | undefined;

  if (flags.length) {
    // A custom entry's flag (Scotland's before the app had it) goes by the
    // name beside it.
    [{ countryCode: code }] = flags;
  } else {
    if (images.length !== 1) return null;
    const heart = heartFileCountry(images[0].src);

    const byName =
      heart ??
      named[0]?.code ??
      texts
        .map((el) => countryOfNumberedText(el.text, own))
        .find((c) => c !== null);

    if (!byName) return null;
    code = byName;
    // A picture over most of the design is its background, not its heart.
    if (heart || !isBackdrop(images[0], canvas)) picture = images[0].id;
  }

  // The names of this country; a flag that stands for another one (Great
  // Britain's beside "Scotland") still goes with the only name there is.
  const matching = named.filter((n) => n.code === code);
  const names =
    matching.length || new Set(named.map((n) => n.code)).size !== 1
      ? matching
      : named;
  const nameCode = names[0]?.code ?? code;
  const taken = new Set(names.map((n) => n.el.id));
  const nameIn = texts.filter(
    (el) => !taken.has(el.id) && findNameIn(el.text, nameCode, own),
  );
  const pairs = texts.filter((el) => !taken.has(el.id) && readPair(el.text));
  const numbers = texts.filter((el) => isNumber(el.text));
  const points = texts.filter((el) => isPoints(el.text));

  return {
    kind: 'one',
    home: homeOf(BUILT_IN.has(code) ? code : nameCode, own, names[0]?.el.text),
    ...(flags.length ? { flags: flags.map((f) => f.id) } : {}),
    ...(picture ? { picture } : {}),
    ...(names.length ? { names: names.map((n) => n.el.id) } : {}),
    ...(nameIn.length ? { nameIn: nameIn.map((el) => el.id) } : {}),
    ...(pairs.length === 1 ? { pair: pairs[0].id } : {}),
    ...(numbers.length === 1 ? { number: numbers[0].id } : {}),
    ...(points.length === 1 ? { points: points[0].id } : {}),
  };
}

function slots(
  leaves: LeafElement[],
  flags: FlagElement[],
  own: readonly OwnName[],
): SlotCountryParts {
  const free = leaves
    .filter((el): el is TextElement => el.type === 'text')
    .map((el) => ({ el, code: countryOfText(el.text, own) }))
    .filter((n) => n.code);
  const distance = (a: Box, b: Box) =>
    Math.hypot(centre(a).x - centre(b).x, centre(a).y - centre(b).y);

  return {
    kind: flags.length >= SLOTS_AS_LIST ? 'list' : 'several',
    slots: inReadingOrder(flags).map((flag) => {
      const [nearest] = free
        .filter((n) => n.code === flag.countryCode)
        .sort((a, b) => distance(a.el, flag) - distance(b.el, flag));

      if (nearest) free.splice(free.indexOf(nearest), 1);

      return {
        flag: flag.id,
        ...(nearest ? { name: nearest.el.id } : {}),
      };
    }),
  };
}

/**
 * The parts of a design a country fills, or null. `own` are the names the
 * open contest gives countries, and its custom entries. What the maker chose
 * when publishing (`design.country`) wins.
 */
export function countryPartsOf(
  design: Design,
  own: readonly OwnName[] = [],
): CountryParts | null {
  if (design.country) {
    return design.country.kind === 'off'
      ? null
      : keepExisting(design, design.country, own);
  }

  return recogniseCountry(design, own);
}

/** The rules alone, whatever the maker chose (the publish dialog). */
export function recogniseCountry(
  design: Design,
  own: readonly OwnName[] = [],
): CountryParts | null {
  const leaves = leavesOf(design);
  const flags = leaves.filter((el): el is FlagElement => el.type === 'flag');
  const countries = new Set(flags.map((f) => f.countryCode)).size;

  if (countries <= 1 && flags.length <= 2) {
    return leaves.some((el) => BOARD_TYPES.has(el.type))
      ? null
      : oneCountry(design.canvas, leaves, flags, own);
  }
  // A participants element lists its own countries, and has its own fields.
  if (leaves.some((el) => el.type === 'participants')) return null;

  return slots(leaves, flags, own);
}

/**
 * The country the design shows now: its maker may have changed the flag and
 * the name in the editor since the choice was stored.
 */
function homeNow(
  design: Design,
  parts: OneCountryParts,
  own: readonly OwnName[],
): OneCountryParts['home'] {
  const flag = findElement(design.elements, parts.flags?.[0] ?? '')?.el;
  const picture = findElement(design.elements, parts.picture ?? '')?.el;
  const name = findElement(design.elements, parts.names?.[0] ?? '')?.el;
  const text = name?.type === 'text' ? name.text : '';
  const code =
    (flag?.type === 'flag' && BUILT_IN.has(flag.countryCode)
      ? flag.countryCode
      : null) ??
    (picture?.type === 'image' ? heartFileCountry(picture.src) : null) ??
    countryOfText(text, own);

  return code ? homeOf(code, own, text) : parts.home;
}

/** Drops parts whose elements are gone (edited since it was published). */
function keepExisting(
  design: Design,
  parts: CountryParts,
  own: readonly OwnName[],
): CountryParts | null {
  const ids = new Set<string>();

  walkElements(design.elements, (el) => ids.add(el.id));
  if (parts.kind !== 'one') {
    const left = parts.slots
      .filter((s) => ids.has(s.flag))
      .map(({ flag, name }) => ({
        flag,
        ...(name && ids.has(name) ? { name } : {}),
      }));

    return left.length ? { ...parts, slots: left } : null;
  }
  const some = (list?: string[]) => {
    const left = list?.filter((id) => ids.has(id));

    return left?.length ? left : undefined;
  };
  const one = (id?: string) => (id && ids.has(id) ? id : undefined);
  const next: OneCountryParts = {
    kind: 'one',
    home: homeNow(design, parts, own),
    flags: some(parts.flags),
    picture: one(parts.picture),
    names: some(parts.names),
    nameIn: some(parts.nameIn),
    pair: one(parts.pair),
    number: one(parts.number),
    points: one(parts.points),
    artist: one(parts.artist),
    song: one(parts.song),
    place: one(parts.place),
    lead: one(parts.lead),
    ...(parts.words ? { words: parts.words } : {}),
  };

  return filledTexts(next).length || next.flags || next.picture ? next : null;
}

const textOf = (design: Design): Map<string, string> => {
  const map = new Map<string, string>();

  walkElements(design.elements, (el) => {
    if (el.type === 'text') map.set(el.id, el.text);
  });

  return map;
};

/**
 * What a copy of one of ours fills. Without a song the country stands in the
 * song's place, and there's no room left for another one's.
 */
export const copiedCountry = (design: Design): Design['country'] => {
  const { country } = design;

  if (country?.kind !== 'one') return country;
  const texts = textOf(design);
  const isKnown = [country.artist, country.song].some(
    (id) => id && texts.get(id)?.trim(),
  );

  return isKnown ? country : { ...country, artist: undefined, song: undefined };
};

/** The texts a one-country design's Country field fills. */
export const filledTexts = (parts: OneCountryParts): string[] => [
  ...(parts.names ?? []),
  ...(parts.nameIn ?? []),
  ...[
    parts.pair,
    parts.number,
    parts.points,
    parts.artist,
    parts.song,
    parts.place,
    parts.lead,
  ].filter((id): id is string => !!id),
];

/* ------------------------------------------------------------------ */
/* Filling in                                                          */
/* ------------------------------------------------------------------ */

const isAllCaps = (text: string) =>
  text === text.toUpperCase() && text !== text.toLowerCase();

/** The new words, in capitals when the ones they replace all were. */
const likeWritten = (next: string, old: string) =>
  isAllCaps(old) ? next.toUpperCase() : next;

/** "TURKIYE!" → "ROMANIA!": only the name goes, with a "The" before it. */
export const writeName = (old: string, name: string): string => {
  const tokens = tokenize(old);

  if (!tokens.length) return name;
  const [first] = tokens;
  const last = tokens[tokens.length - 1];
  const core = tokens.length > 1 && first.word === 'the' ? tokens[1] : first;

  return (
    old.slice(0, first.start) +
    likeWritten(name, old.slice(core.start, last.end)) +
    old.slice(last.end)
  );
};

const writeNameIn = (
  old: string,
  name: string,
  home: string,
  own: readonly OwnName[],
): string => {
  const at = findNameIn(old, home, own);

  return at
    ? old.slice(0, at.start) +
        likeWritten(name, old.slice(at.start, at.end)) +
        old.slice(at.end)
    : old;
};

const quoteLike = (next: string, old: string) => {
  const quoted = QUOTED.exec(old);

  return quoted ? `${quoted[1]}${next}${quoted[3]}` : next;
};

/** "Naré – “BOO!”" with another entry's; empty when nothing is known. */
export const writePair = (
  old: string,
  entry: Pick<FillEntry, 'artist' | 'song'>,
): string => {
  const { artist, song } = entry;
  const pair = readPair(old);

  if (!artist && !song) return '';
  if (!pair) return [artist, song].filter(Boolean).join(' – ');
  const next =
    artist && song
      ? `${quoteLike(artist, pair.artist)}${pair.dash}${quoteLike(
          song,
          pair.song,
        )}`
      : artist
      ? quoteLike(artist, pair.artist)
      : quoteLike(song!, pair.song);

  return pair.before + likeWritten(next, old) + pair.after;
};

export const writeNumber = (old: string, number?: number): string =>
  number === undefined
    ? ''
    : // Nothing was known where it was saved.
    !old.trim()
    ? String(number)
    : old.replace(/\d+/, (digits) =>
        String(number).padStart(
          digits.startsWith('0') ? digits.length : 1,
          '0',
        ),
      );

export const writePoints = (old: string, points?: number): string =>
  points === undefined
    ? ''
    : // A number of its own, with the word in another text.
    /^\s*\d*\s*$/.test(old)
    ? String(points)
    : old.replace(POINTS, (_, _digits, word) => `${points}${word}`);

/** What filling in changes: new texts, flags, and pictures that become hearts. */
export interface CountryFill {
  /** Text element id → its new words; empty = not drawn. */
  texts: Record<string, string>;
  /** Flag element id → its country; null = not drawn. */
  flags: Record<string, Pick<FillEntry, 'code' | 'flag'> | null>;
  /** Image element id → the country of the heart in its place. */
  hearts: Record<string, Pick<FillEntry, 'code' | 'flag'>>;
}

export const EMPTY_FILL: CountryFill = { texts: {}, flags: {}, hearts: {} };

const flagOf = ({ code, flag, flagCode }: FillEntry) => ({
  code: flagCode ?? code,
  ...(flag ? { flag } : {}),
});

/**
 * A one-country design for another entry. The design's own country gives back
 * what the maker saved, not our version of it.
 */
export function fillCountry(
  design: Design,
  parts: OneCountryParts,
  entry: FillEntry,
  own: readonly OwnName[] = [],
): CountryFill {
  if (entry.code === parts.home.code) return EMPTY_FILL;
  const saved = textOf(design);
  const texts: Record<string, string> = {};
  const write = (
    id: string | undefined,
    next: (old: string, id: string) => string,
  ) => {
    // A text can hold two parts ("Greece, 288 points"): one after the other.
    if (id && saved.has(id)) texts[id] = next(texts[id] ?? saved.get(id)!, id);
  };
  // The name may be written as another country than the flag's.
  const names = parts.names ?? [];
  const nameCode =
    (names.length && countryOfText(saved.get(names[0]) ?? '', own)) ||
    parts.home.code;
  const known = [...own, parts.home];

  names.forEach((id) => write(id, (old) => writeName(old, entry.name)));
  (parts.nameIn ?? []).forEach((id) =>
    write(id, (old) => writeNameIn(old, entry.name, nameCode, known)),
  );
  write(parts.pair, (old) => writePair(old, entry));
  write(parts.number, (old) => writeNumber(old, entry.number));
  const points = parts.place ? entry.final?.points : entry.points;
  const words = pictureWords(parts.words ?? 'en');

  write(parts.points, (old) => writePoints(old, points));
  write(parts.artist, (old) => likeWritten(entry.artist ?? '', old));
  write(parts.song, (old) => likeWritten(entry.song ?? '', old));
  write(parts.place, (old) =>
    // Without a result whoever is picked for a winner's picture has won.
    entry.final === undefined && old !== words('winner.title')
      ? ''
      : placeText(words, entry.final),
  );
  write(parts.lead, () => leadText(words, entry.final));

  return {
    texts,
    flags: Object.fromEntries(
      (parts.flags ?? []).map((id) => [id, flagOf(entry)]),
    ),
    hearts: parts.picture ? { [parts.picture]: flagOf(entry) } : {},
  };
}

/**
 * Several flags: the countries through the places in order. A place whose
 * country stays the one saved there isn't touched; left-over places and their
 * names aren't drawn.
 */
export function fillSlots(
  design: Design,
  parts: SlotCountryParts,
  entries: readonly (FillEntry | null)[],
): CountryFill {
  const saved = textOf(design);
  const codes = new Map<string, FlagElement>();

  walkElements(design.elements, (el) => {
    if (el.type === 'flag') codes.set(el.id, el);
  });
  const fill: CountryFill = { texts: {}, flags: {}, hearts: {} };

  parts.slots.forEach(({ flag, name }, i) => {
    const entry = entries[i] ?? null;
    const was = codes.get(flag);

    if (entry && was && entry.code === was.countryCode) return;
    fill.flags[flag] = entry ? flagOf(entry) : null;
    if (name && saved.has(name)) {
      fill.texts[name] = entry ? writeName(saved.get(name)!, entry.name) : '';
    }
  });

  return fill;
}

/** The app's 2026 heart in the place of a heart that was a picture. */
const heartInPlaceOf = (
  el: ImageElement,
  { code, flag }: Pick<FillEntry, 'code' | 'flag'>,
): FlagElement => ({
  id: el.id,
  ...(el.name ? { name: el.name } : {}),
  type: 'flag',
  x: el.x,
  y: el.y,
  w: el.w,
  h: el.h,
  rotation: el.rotation,
  opacity: el.opacity,
  locked: el.locked,
  hidden: el.hidden,
  countryCode: code,
  shape: 'heart',
  use2026WhiteHeart: true,
  ...(flag ? { flag } : {}),
});

/** The design with a fill applied; the design itself when there's nothing. */
export function applyCountryFill(design: Design, fill: CountryFill): Design {
  const elements = mapElements(design.elements, (el) => {
    if (el.type === 'text' && fill.texts[el.id] !== undefined) {
      return fill.texts[el.id] === el.text
        ? el
        : { ...el, text: fill.texts[el.id] };
    }
    if (el.type === 'flag' && el.id in fill.flags) {
      const next = fill.flags[el.id];

      if (!next) return { ...el, hidden: true };
      const changed: FlagElement = { ...el, countryCode: next.code };

      if (next.flag) changed.flag = next.flag;
      else delete changed.flag;

      return changed;
    }
    if (el.type === 'image' && fill.hearts[el.id]) {
      return heartInPlaceOf(el, fill.hearts[el.id]);
    }

    return el;
  });

  return elements === design.elements ? design : { ...design, elements };
}

/** The countries a design with several flags has, in its places' order. */
export function savedCountries(
  design: Design,
  parts: SlotCountryParts,
  own: readonly OwnName[] = [],
): FillEntry[] {
  const saved = textOf(design);
  const flags = new Map<string, FlagElement>();

  walkElements(design.elements, (el) => {
    if (el.type === 'flag') flags.set(el.id, el);
  });

  return parts.slots.flatMap(({ flag, name }) => {
    const el = flags.get(flag);

    if (!el) return [];

    return [
      {
        ...homeOf(el.countryCode, own, name ? saved.get(name) : undefined),
        ...(el.flag && !BUILT_IN.has(el.countryCode) ? { flag: el.flag } : {}),
      },
    ];
  });
}
