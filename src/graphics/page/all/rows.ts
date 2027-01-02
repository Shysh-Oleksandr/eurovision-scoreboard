import { EMPTY_PHOTO, isEmptyPhoto } from '../../model/assetRefs';
import type { OneCountryParts } from '../../model/design';
import { FillEntry, filledTexts } from '../../templates/countryParts';
import type { NewsMessage, OwnChoices } from '../../templates/own/types';
import type { FieldValues } from '../designFor';

/**
 * What belongs to one entry and what all of them share
 * (docs/graphics-studio.md §16). Pure: the list shows it, the pictures are
 * drawn from it, and the device keeps the choices.
 */

/** A photo an entry has here. */
export interface RowPhoto {
  /** `asset:<id>`, or nobody's (`EMPTY_PHOTO`) where its maker's was. */
  src: string;
  /** A small copy for the row: the photo itself has millions of pixels. */
  thumb: string;
}

/** What's set in the list. Everything else is the form's. */
export interface AllChoices {
  /** Who's in it; absent: who it opens with. */
  scope?: string;
  /** Entries without their tick, by code. */
  off: Readonly<Record<string, true>>;
  /** A photo each, or the form's for all; absent: by the design's type. */
  photoMode?: 'each' | 'same';
  photos: Readonly<Record<string, RowPhoto>>;
  /** Code → field path → what's typed there. */
  texts: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /** A country's news: one for all, or by what's known of each. */
  message?: 'auto' | NewsMessage;
  messages: Readonly<Record<string, NewsMessage>>;
}

export const NO_CHOICES: AllChoices = {
  off: {},
  photos: {},
  texts: {},
  messages: {},
};

export const textPath = (id: string) => `el.${id}.text`;
export const photoPath = (id: string) => `el.${id}.src`;

/** The fields that are an entry's own: what Country fills. */
export const ownTextPaths = (parts: OneCountryParts): string[] => [
  ...new Set(filledTexts(parts).map(textPath)),
];

export interface RowSources {
  /** The form's changes. */
  form: FieldValues;
  parts: OneCountryParts;
  /** The element the photo goes into; null without a place for one. */
  photoId: string | null;
  isEach: boolean;
  /**
   * Whose photo and texts a fan's design has: they stay on this country
   * only. Ours have nobody's.
   */
  makersCode: string | null;
  choices: AllChoices;
  /** A country's news, while its words aren't typed by hand. */
  messageOf?: (code: string) => NewsMessage;
}

/** What one entry's picture is drawn with, for `designFor`. */
export interface RowInput {
  values: FieldValues;
  choices?: Partial<OwnChoices>;
}

/** The form's changes that go to every picture. */
export const sharedValues = ({
  form,
  parts,
  photoId,
  isEach,
}: Pick<RowSources, 'form' | 'parts' | 'photoId' | 'isEach'>): FieldValues => {
  const shared = new Map(form);

  ownTextPaths(parts).forEach((path) => shared.delete(path));
  if (photoId && isEach) shared.delete(photoPath(photoId));

  return shared;
};

export function rowInput(
  sources: RowSources,
  shared: FieldValues,
  code: string,
): RowInput {
  const { photoId, isEach, makersCode, choices, messageOf } = sources;
  const values = new Map(shared);

  if (photoId && isEach) {
    const photo = choices.photos[code]?.src;

    // Without a change a fan's design shows the photo it was saved with.
    if (photo || code !== makersCode) {
      values.set(photoPath(photoId), photo ?? EMPTY_PHOTO);
    }
  }
  Object.entries(choices.texts[code] ?? {}).forEach(([path, text]) =>
    values.set(path, text),
  );

  return {
    values,
    ...(messageOf ? { choices: { message: messageOf(code) } } : {}),
  };
}

export interface Gaps {
  photo: number;
  song: number;
  number: number;
}

/**
 * What the ticked entries lack. Songs and numbers only when somebody in the
 * list has one: what nobody has isn't missing, the contest just has none.
 */
export function gapsOf(
  sources: Pick<
    RowSources,
    'parts' | 'photoId' | 'isEach' | 'makersCode' | 'choices'
  >,
  makersPhoto: string | undefined,
  entries: readonly FillEntry[],
): Gaps {
  const { parts, photoId, isEach, makersCode, choices } = sources;
  const ticked = entries.filter((e) => !choices.off[e.code]);
  const songIds = [parts.pair, parts.song, parts.artist].filter(
    (id): id is string => !!id,
  );
  /** Typed in its row, or saved by its maker. */
  const isKnown = (code: string, ids: string[]) => {
    const typed = ids
      .map((id) => choices.texts[code]?.[textPath(id)])
      .filter((text) => text !== undefined);

    return typed.length
      ? typed.some((text) => text.trim())
      : code === makersCode;
  };
  const count = (ids: string[], has: (entry: FillEntry) => boolean): number => {
    const without = ids.length
      ? ticked.filter((e) => !has(e) && !isKnown(e.code, ids))
      : [];

    return entries.some(has) ? without.length : 0;
  };

  return {
    photo:
      photoId && isEach
        ? ticked.filter(
            (e) => !photoOf({ choices, makersCode }, makersPhoto, e.code),
          ).length
        : 0,
    song: count(songIds, (e) => !!(e.artist || e.song)),
    number: count(
      parts.number ? [parts.number] : [],
      (e) => e.number !== undefined,
    ),
  };
}

const without = <T>(
  record: Readonly<Record<string, T>>,
  key: string,
): Record<string, T> => {
  const left = { ...record };

  delete left[key];

  return left;
};

export const setTick = (
  choices: AllChoices,
  codes: readonly string[],
  isOn: boolean,
): AllChoices => {
  const off = { ...choices.off };

  codes.forEach((code) => {
    if (isOn) delete off[code];
    else off[code] = true;
  });

  return { ...choices, off };
};

export const setRowText = (
  choices: AllChoices,
  code: string,
  path: string,
  text: string,
): AllChoices => ({
  ...choices,
  texts: {
    ...choices.texts,
    [code]: { ...choices.texts[code], [path]: text },
  },
});

/** A photo in a row, or none: null takes away what was added. */
export const setRowPhoto = (
  choices: AllChoices,
  code: string,
  photo: RowPhoto | null,
): AllChoices => ({
  ...choices,
  photos: photo
    ? { ...choices.photos, [code]: photo }
    : without(choices.photos, code),
});

/** The photo a row has: its own, or its maker's, which has no small copy. */
export const photoOf = (
  { choices, makersCode }: Pick<RowSources, 'choices' | 'makersCode'>,
  makersPhoto: string | undefined,
  code: string,
): RowPhoto | null => {
  const photo =
    choices.photos[code] ??
    (code === makersCode && makersPhoto
      ? { src: makersPhoto, thumb: '' }
      : null);

  return photo && !isEmptyPhoto(photo.src) ? photo : null;
};

/** No photo in a row; the maker's would be back without saying so. */
const emptied = (
  choices: AllChoices,
  makersCode: string | null,
  code: string,
) =>
  setRowPhoto(
    choices,
    code,
    code === makersCode ? { src: EMPTY_PHOTO, thumb: '' } : null,
  );

/** Puts a photo into a row, or takes the one there away (null). */
export const changePhoto = (
  choices: AllChoices,
  makersCode: string | null,
  code: string,
  photo: RowPhoto | null,
): AllChoices =>
  photo
    ? setRowPhoto(choices, code, photo)
    : emptied(choices, makersCode, code);

/** Two rows change photos; one without gives its empty place. */
export const swapPhotos = (
  choices: AllChoices,
  makersCode: string | null,
  makersPhoto: string | undefined,
  a: string,
  b: string,
): AllChoices => {
  const of = (code: string) =>
    photoOf({ choices, makersCode }, makersPhoto, code);

  return changePhoto(
    changePhoto(choices, makersCode, a, of(b)),
    makersCode,
    b,
    of(a),
  );
};

/** Something is set that Start again would take back. */
export const isChanged = ({
  off,
  photos,
  texts,
  messages,
  scope,
  photoMode,
  message,
}: AllChoices): boolean =>
  [off, photos, texts, messages].some((r) => Object.keys(r).length > 0) ||
  scope !== undefined ||
  photoMode !== undefined ||
  message !== undefined;

/* ------------------------------------------------------------------ */
/* Between the form and the list                                       */
/* ------------------------------------------------------------------ */

/** The form's own changes of the country on screen, as they were last seen. */
export type Carried = Readonly<Record<string, unknown>>;

const ownOf = (form: FieldValues, paths: readonly string[]): Carried =>
  Object.fromEntries(
    paths.filter((p) => form.has(p)).map((p) => [p, form.get(p)]),
  );

/**
 * Opening the list: what the form has of its own goes to the country on
 * screen. Only what changed since the last time: a photo stays in the form
 * when another country is picked, and isn't that one's for it.
 */
export function carryIn(
  choices: AllChoices,
  form: FieldValues,
  paths: { texts: readonly string[]; photo: string | null },
  code: string,
  last: Carried,
  thumbOf: (src: string) => string,
): { choices: AllChoices; carried: Carried } {
  const carried = ownOf(form, [
    ...paths.texts,
    ...(paths.photo ? [paths.photo] : []),
  ]);
  let next = choices;

  Object.entries(carried).forEach(([path, value]) => {
    if (value === last[path]) return;
    if (path === paths.photo) {
      const src = String(value ?? '');

      next = setRowPhoto(next, code, { src, thumb: thumbOf(src) });
    } else {
      next = setRowText(next, code, path, String(value ?? ''));
    }
  });

  return { choices: next, carried };
}

/**
 * Back in the form, which shows the same country as before: with what its
 * row has now.
 */
export function carryOut(
  choices: AllChoices,
  form: FieldValues,
  paths: { texts: readonly string[]; photo: string | null },
  code: string,
): {
  form: Map<string, unknown>;
  carried: Carried;
  /** Something in it differs from before. */
  isNew: boolean;
} {
  const next = new Map(form);

  paths.texts.forEach((path) => {
    const text = choices.texts[code]?.[path];

    if (text === undefined) next.delete(path);
    else next.set(path, text);
  });
  if (paths.photo) {
    const photo = choices.photos[code]?.src;

    if (photo) next.set(paths.photo, photo);
    // It was taken out of its row.
    else if (!isEmptyPhoto(String(next.get(paths.photo) ?? ''))) {
      next.delete(paths.photo);
    }
  }

  return {
    form: next,
    isNew:
      next.size !== form.size ||
      [...next].some(([path, value]) => form.get(path) !== value),
    carried: ownOf(next, [
      ...paths.texts,
      ...(paths.photo ? [paths.photo] : []),
    ]),
  };
}
