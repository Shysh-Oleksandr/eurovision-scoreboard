'use client';
import { useMemo } from 'react';

import { getEditionShows } from '../../data/editionShows';
import type { OwnFacts } from '../../templates/own/types';
import { findFillEntry, toFillEntry } from '../fillEntries';
import type { FillData } from '../useFillGroups';

import { useOwnStages } from './useOwnStages';

import { useContestLogo } from '@/contestLogo/useContestLogo';
import { DEFAULT_HOSTING_COUNTRY_CODE } from '@/data/data';
import { isStillTheEdition } from '@/editionLogos/editionLogos';
import { useGeneralStore } from '@/state/generalStore';

/** What our designs fill themselves in with, from the contest in the app. */
export function useOwnFacts(
  fill: FillData,
  savedTop: string[] | null = null,
): OwnFacts {
  const contestName = useGeneralStore((s) => s.settings.contestName);
  const contestYear = useGeneralStore((s) => s.settings.contestYear);
  const contestType = useGeneralStore((s) => s.settings.contestType);
  const hostCode = useGeneralStore((s) => s.settings.hostingCountryCode);
  const editionYear = useGeneralStore((s) => s.year);
  const getHostingCountry = useGeneralStore((s) => s.getHostingCountry);
  const stages = useOwnStages();
  const logo = useContestLogo()?.display;
  const logoAspect = logo?.aspect;
  const logoBacking = logo?.backing;
  const whiteHearts = useGeneralStore(
    (s) => s.settings.shouldUse2026WhiteHeartFlags,
  );

  return useMemo(() => {
    const host = getHostingCountry();
    const isEdition = isStillTheEdition({
      year: editionYear,
      contestType,
      contestName,
      contestYear,
      hostCode: hostCode || DEFAULT_HOSTING_COUNTRY_CODE,
    });
    const edition = isEdition
      ? { type: contestType, year: Number(editionYear) }
      : null;
    const series = contestName.trim() || 'Eurovision';
    const year = String(contestYear || new Date().getFullYear());

    return {
      contest: fill.contestName || `${series} ${year}`,
      series,
      year,
      edition,
      stages,
      savedTop,
      shows: edition && getEditionShows(edition),
      logo: logoAspect
        ? { aspect: logoAspect, hasBacking: !!logoBacking }
        : null,
      host: findFillEntry(fill.groups, host.code) ?? toFillEntry(host),
      groups: fill.groups,
      whiteHearts,
    };
    // `getHostingCountry` reads the host code and the custom entries, which
    // `fill` follows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    fill,
    stages,
    savedTop,
    contestName,
    contestYear,
    contestType,
    hostCode,
    editionYear,
    logoAspect,
    logoBacking,
    whiteHearts,
  ]);
}
