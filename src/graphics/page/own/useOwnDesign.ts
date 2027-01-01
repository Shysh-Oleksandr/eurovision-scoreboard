'use client';
import { useTranslations } from 'next-intl';
import { useCallback, useMemo, useState } from 'react';

import type { DataBinding, Design } from '../../model/design';
import { designThemeFromActive } from '../../model/designTheme';
import type { FillEntry } from '../../templates/countryParts';
import { getOwnDesign } from '../../templates/own';
import type {
  OwnChoices,
  OwnDesign,
  OwnFacts,
  OwnInput,
} from '../../templates/own/types';
import { PictureWords, pictureWords } from '../../templates/own/words';
import { findFillEntry } from '../fillEntries';
import type { FillData } from '../useFillGroups';

import { readLastPicked, rememberPicked } from './lastPicked';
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
});

const NO_PHOTOS: OwnInput['photos'] = {};
const NO_LISTS: OwnInput['lists'] = {};
const NO_SOURCE: OwnInput['source'] = {};

/** One of ours as it opens: what the tiles in the libraries show. */
export const openingDesign = (
  own: OwnDesign,
  facts: OwnFacts,
  theme: OwnChoices['theme'],
  words: PictureWords,
  name: string,
  lastPicked: FillEntry | null = null,
): Design =>
  own.build({
    facts,
    choices: defaultChoices(own, theme),
    entry: own.country?.(facts, lastPicked) ?? null,
    photos: NO_PHOTOS,
    lists: NO_LISTS,
    source: NO_SOURCE,
    words,
    lang: 'en-GB',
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
  isChanged: boolean;
  reset: () => void;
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
  id: string | null,
  fill: FillData,
  { photos, lists }: Pick<OwnInput, 'photos' | 'lists'>,
  data: DataBinding | undefined,
): OwnPage | null {
  const t = useTranslations('graphics.own');
  const own = id ? getOwnDesign(id) : undefined;
  const facts = useOwnFacts(fill);
  const appTheme = useAppTheme();
  const [edits, setEdits] = useState(NO_EDITS);
  const [lastCode] = useState(readLastPicked);
  const choices = useMemo(
    () => own && { ...defaultChoices(own, appTheme), ...edits.choices },
    [own, appTheme, edits.choices],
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
  const name = own ? t(`name.${own.id}`) : '';
  const design = useMemo(
    () =>
      own && choices
        ? own.build({
            facts,
            choices,
            entry,
            photos,
            lists,
            source,
            words: pictureWords('en'),
            lang: 'en-GB',
            name,
          })
        : null,
    [own, facts, choices, entry, photos, lists, source, name],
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
  const reset = useCallback(() => setEdits(NO_EDITS), []);

  return useMemo(
    () =>
      own && choices && design
        ? {
            own,
            facts,
            choices,
            choose,
            entry,
            pick,
            design,
            isChanged: edits !== NO_EDITS,
            reset,
          }
        : null,
    [own, facts, choices, choose, entry, pick, design, edits, reset],
  );
}
