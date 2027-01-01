'use client';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';

import type { Design } from '../../model/design';
import { OWN_DESIGNS } from '../../templates/own';
import type { OwnDesign } from '../../templates/own/types';
import { findFillEntry } from '../fillEntries';
import { useFillGroups } from '../useFillGroups';

import { readLastPicked } from './lastPicked';
import { readSavedTop } from './savedTop';
import { openingDesign, useAppTheme, useContestKey } from './useOwnDesign';
import { useOwnFacts } from './useOwnFacts';

/** Every design of ours as it opens now, for the libraries' tiles. */
export function useOwnTiles(): { own: OwnDesign; design: Design }[] {
  const t = useTranslations('graphics.own');
  const locale = useLocale();
  const fill = useFillGroups();
  const contestKey = useContestKey();
  const savedTop = useMemo(() => readSavedTop(contestKey), [contestKey]);
  const facts = useOwnFacts(fill, savedTop);
  const theme = useAppTheme();
  const [lastCode] = useState(readLastPicked);

  return useMemo(() => {
    const last = (lastCode && findFillEntry(facts.groups, lastCode)) || null;

    return OWN_DESIGNS.map((own) => ({
      own,
      design: openingDesign(
        own,
        facts,
        theme,
        locale,
        t(`name.${own.id}`),
        last,
      ),
    }));
  }, [facts, theme, lastCode, locale, t]);
}
