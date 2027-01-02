'use client';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useMemo, useState } from 'react';

import { EMPTY_PHOTO } from '../../model/assetRefs';
import type { DataBinding, Design } from '../../model/design';
import { designThemeFromActive } from '../../model/designTheme';
import { findElement } from '../../model/elements';
import type { FillEntry } from '../../templates/countryParts';
import { getOwnDesign } from '../../templates/own';
import type {
  OwnChoices,
  OwnDesign,
  OwnFacts,
  OwnInput,
  OwnShape,
} from '../../templates/own/types';
import { pictureWords } from '../../templates/own/words';
import type { OwnBuildInput } from '../designFor';
import { findFillEntry } from '../fillEntries';
import type { PhotoPlaceOf } from '../photo/usePagePhotos';
import type { FillData } from '../useFillGroups';

import { readLastPicked, rememberPicked } from './lastPicked';
import { forgetTop, readSavedTop, saveTop } from './savedTop';
import { useOwnFacts } from './useOwnFacts';
import { useOwnSource } from './useOwnSource';

import { useGeneralStore } from '@/state/generalStore';

export const defaultChoices = (
  own: OwnDesign,
  theme: OwnChoices['theme'],
): OwnChoices => ({
  shape: own.shapes[0],
  background: own.backgrounds[0],
  theme,
  english: false,
  message: 'in',
  names: false,
  alsoOut: false,
  songs: false,
  hosts: 3,
});

const NO_PHOTOS: OwnInput['photos'] = {};
const NO_TYPED: OwnInput['typed'] = {};
const NO_LISTS: OwnInput['lists'] = {};
const NO_SOURCE: OwnInput['source'] = {};

/** One of ours as it opens: what the tiles in the libraries show. */
export const openingDesign = (
  own: OwnDesign,
  facts: OwnFacts,
  theme: OwnChoices['theme'],
  lang: string,
  name: string,
  lastPicked: FillEntry | null = null,
  shape: OwnShape = own.shapes[0],
): Design =>
  own.build({
    facts,
    choices: { ...defaultChoices(own, theme), shape },
    entry: own.country?.(facts, lastPicked) ?? null,
    photos: NO_PHOTOS,
    typed: NO_TYPED,
    lists: NO_LISTS,
    source: NO_SOURCE,
    words: pictureWords(lang),
    lang,
    name,
  });

/** The app's theme as a design's. */
export function useAppTheme(): OwnChoices['theme'] {
  const themeYear = useGeneralStore((s) => s.themeYear);
  const customTheme = useGeneralStore((s) => s.customTheme);

  return useMemo(
    () => designThemeFromActive({ themeYear, customTheme }),
    [themeYear, customTheme],
  );
}

/** What a contest's own choices are kept under: itself, or its edition. */
export const useContestKey = (): string =>
  useGeneralStore(
    (s) =>
      s.activeContest?._id ??
      [
        s.settings.contestType,
        s.settings.contestName,
        s.settings.contestYear,
      ].join(' '),
  );

/** One of our designs while its page is open. */
export interface OwnPage {
  own: OwnDesign;
  facts: OwnFacts;
  choices: OwnChoices;
  choose: (patch: Partial<OwnChoices>) => void;
  /** The Country field's; null while there's nobody to show. */
  entry: FillEntry | null;
  pick: (entry: FillEntry) => void;
  /** As built from the contest and the choices, before anything typed. */
  design: Design;
  /** What it's built from, for another entry (../designFor.ts). */
  input: OwnBuildInput;
  /** Where a photo goes, also before there is one. */
  photoPlace: PhotoPlaceOf;
  isChanged: boolean;
  /** Another design opened in its place. */
  reset: () => void;
  /** Also forgets what the device keeps. */
  startAgain: () => void;
  /** Hears every change in the form: some are kept on the device. */
  remember: (path: string, value: unknown) => void;
}

interface Edits {
  choices: Partial<OwnChoices>;
  entry: FillEntry | null;
}
const NO_EDITS: Edits = { choices: {}, entry: null };

/**
 * Builds the design of `id` again with every choice; null for other designs.
 * `photos` are the pictures the fan added, which change some layouts, and
 * `lists` the lists they changed, which headings count.
 */
export function useOwnDesign(
  { id, shape }: { id?: string; shape?: OwnShape },
  fill: FillData,
  { photos, typed, lists }: Pick<OwnInput, 'photos' | 'typed' | 'lists'>,
  data: DataBinding | undefined,
): OwnPage | null {
  const t = useTranslations('graphics.own');
  const locale = useLocale();
  const own = id ? getOwnDesign(id) : undefined;
  const contestKey = useContestKey();
  const [savedTop, setSavedTop] = useState(() => readSavedTop(contestKey));
  const facts = useOwnFacts(fill, savedTop);
  const appTheme = useAppTheme();
  const [edits, setEdits] = useState(NO_EDITS);
  const [lastCode] = useState(readLastPicked);
  const choices = useMemo(
    () =>
      own && {
        ...defaultChoices(own, appTheme),
        ...(shape ? { shape } : {}),
        ...edits.choices,
      },
    [own, appTheme, shape, edits.choices],
  );
  // Points and places follow the open contest while the page is open.
  const entry = useMemo(() => {
    if (!own?.country) return null;
    const { entry: picked } = edits;

    if (picked) return findFillEntry(facts.groups, picked.code) ?? picked;
    const last = lastCode ? findFillEntry(facts.groups, lastCode) : undefined;

    return own.country(facts, last ?? null);
  }, [own, edits, facts, lastCode]);
  const source = useOwnSource(own?.hasData ? data : undefined, facts);
  const lang = choices?.english ? 'en' : locale;
  const name = own ? t(`name.${own.id}`) : '';
  const shared = useMemo<OwnBuildInput | null>(
    () =>
      choices
        ? { facts, choices, source, words: pictureWords(lang), lang, name }
        : null,
    [facts, choices, source, lang, name],
  );
  const input = useMemo<OwnInput | null>(
    () => shared && { ...shared, entry, photos, typed, lists },
    [shared, entry, photos, typed, lists],
  );
  const design = useMemo(
    () => (own && input ? own.build(input) : null),
    [own, input],
  );
  const photoPlace = useCallback<PhotoPlaceOf>(
    (id) => {
      if (!own || !input) return null;
      const el = findElement(
        own.build({ ...input, photos: { [id]: EMPTY_PHOTO, ...input.photos } })
          .elements,
        id,
      )?.el;

      return el?.type === 'image' && el.w && el.h
        ? { w: el.w, h: el.h, mask: el.mask, radius: el.radius, fit: el.fit }
        : null;
    },
    [own, input],
  );
  const choose = useCallback(
    (patch: Partial<OwnChoices>) =>
      setEdits((e) => ({ ...e, choices: { ...e.choices, ...patch } })),
    [],
  );
  const pick = useCallback((next: FillEntry) => {
    rememberPicked(next.code);
    setEdits((e) => ({ ...e, entry: next }));
  }, []);
  const isTop = own?.id === 'myTop10';
  const reset = useCallback(() => setEdits(NO_EDITS), []);
  const startAgain = useCallback(() => {
    setEdits(NO_EDITS);
    if (isTop) {
      forgetTop(contestKey);
      setSavedTop(null);
    }
  }, [isTop, contestKey]);
  const remember = useCallback(
    (path: string, value: unknown) => {
      if (isTop && path === 'data') saveTop(contestKey, value as DataBinding);
    },
    [isTop, contestKey],
  );

  return useMemo(
    () =>
      own && choices && shared && design
        ? {
            own,
            facts,
            choices,
            choose,
            entry,
            pick,
            design,
            input: shared,
            photoPlace,
            isChanged: edits !== NO_EDITS || (isTop && !!savedTop),
            reset,
            startAgain,
            remember,
          }
        : null,
    [
      own,
      facts,
      choices,
      choose,
      entry,
      pick,
      design,
      shared,
      photoPlace,
      edits,
      isTop,
      savedTop,
      reset,
      startAgain,
      remember,
    ],
  );
}
