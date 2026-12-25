'use client';
import { useTranslations } from 'next-intl';
import React, { useEffect, useId, useMemo, useState } from 'react';

import { NATIONAL_FINAL_PREFIX, PickerItem } from './pickerItems';
import PickerMark from './PickerMark';

import {
  useOfficialLineupsOfYearsQuery,
  useOfficialLineupsQuery,
  useOfficialLineupYearsQuery,
} from '@/api/lineupLibrary';
import SegmentedTabs from '@/components/common/SegmentedTabs';
import { QueryNotice } from '@/components/offline/OfflineNotice';
import { ALL_COUNTRIES } from '@/data/countries/common-countries';
import { lineupNameWithoutYear } from '@/helpers/lineupNames';
import { queryView } from '@/hooks/useQueryView';
import { useIsOffline } from '@/state/connectivityStore';
import { getHostingLogoByCountryCode } from '@/theme/hosting';
import { LineupSummary } from '@/types/lineupLibrary';

const COUNTRY_NAMES = new Map(ALL_COUNTRIES.map((c) => [c.code, c.name]));

/** A library lineup as a picker item (searchable by its name and country). */
export const lineupToPickerItem = (lineup: LineupSummary): PickerItem => ({
  value: `${NATIONAL_FINAL_PREFIX}${lineup._id}`,
  year: lineup.year,
  name: lineup.name,
  host: COUNTRY_NAMES.get(lineup.countryCode) ?? lineup.countryCode,
  imageUrl: getHostingLogoByCountryCode(lineup.countryCode) || undefined,
  isHeart: true,
});

/**
 * The years with official lineups, newest first, and the one shown. While
 * `searching`, every year's lineups too: search isn't limited to the year on
 * screen.
 */
export const useNationalFinals = (open: boolean, searching: boolean) => {
  const offline = useIsOffline();
  const years = useOfficialLineupYearsQuery(open);
  const [year, setYear] = useState<number | null>(null);
  const shownYear = year ?? years.data?.[0]?.year ?? null;
  const lineups = useOfficialLineupsQuery(shownYear, open);
  const allYears = useMemo(
    () => years.data?.map((y) => y.year) ?? [],
    [years.data],
  );
  const all = useOfficialLineupsOfYearsQuery(allYears, open && searching);

  useEffect(() => {
    if (!open) setYear(null);
  }, [open]);

  // The years first, then the shown year's lineups (docs/offline-mode.md).
  const yearsView = queryView(years, offline);
  const view =
    yearsView !== 'ready' || !shownYear
      ? yearsView
      : queryView(lineups, offline);

  return {
    years: allYears,
    year: shownYear,
    setYear,
    lineups: lineups.data ?? [],
    allLineups: all.lineups,
    searchLoading: searching && (years.isLoading || all.isLoading),
    view,
    retry: () => {
      if (yearsView !== 'ready') void years.refetch();
      else void lineups.refetch();
    },
  };
};

type NationalFinalsTabProps = {
  finals: ReturnType<typeof useNationalFinals>;
  value: string;
  onPick: (item: PickerItem) => void;
};

/**
 * The picker's National finals tab: the library's official lineups by year,
 * then country, as hearts with the final's name ("18 of 30" while still
 * being announced). Picking one opens it as a new contest.
 */
const NationalFinalsTab = ({
  finals,
  value,
  onPick,
}: NationalFinalsTabProps) => {
  const t = useTranslations('lineupLibrary.picker');
  const { years, year, setYear, lineups, view, retry } = finals;
  const yearsLabelId = useId();

  if (view !== 'ready') {
    return <QueryNotice view={view} onRetry={retry} className="py-8" />;
  }

  if (years.length === 0 || !year) {
    return (
      <div className="px-3 py-5 text-center">
        <p className="text-[14.5px] font-extrabold text-white">
          {t('emptyTitle')}
        </p>
        <p className="mx-auto mt-1.5 max-w-[290px] text-[13px] font-semibold leading-normal text-white/70">
          {t('emptyHint')}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      {years.length > 1 && (
        <>
          <span id={yearsLabelId} className="sr-only">
            {t('year')}
          </span>
          <SegmentedTabs
            tabs={years.map((y) => ({ value: String(y), label: String(y) }))}
            value={String(year)}
            onChange={(v) => setYear(Number(v))}
            ariaLabelledBy={yearsLabelId}
            className="flex self-start"
          />
        </>
      )}
      <div
        role="listbox"
        aria-label={t('listLabel', { year })}
        className="dp-pick-options grid grid-cols-3 gap-1.5"
      >
        {lineups.map((lineup) => {
          const item = lineupToPickerItem(lineup);
          const on = item.value === value;

          return (
            <button
              key={lineup._id}
              type="button"
              role="option"
              aria-selected={on}
              aria-label={`${lineup.name}, ${item.host}`}
              onClick={() => onPick(item)}
              className={`dp-pick-tile relative flex min-w-0 flex-col items-center gap-1 rounded-[11px] px-1.5 pb-2 pt-2.5 text-center ${
                on ? 'is-on' : ''
              }`}
            >
              {!lineup.complete && (
                <span
                  aria-hidden="true"
                  className="absolute right-2 top-2 size-[7px] rounded-full bg-accent"
                />
              )}
              <PickerMark item={item} size="latest" />
              <span className="line-clamp-2 max-w-full text-[12.5px] font-extrabold leading-tight">
                {lineupNameWithoutYear(lineup.name)}
              </span>
              {!lineup.complete && (
                <span className="text-[11.5px] font-semibold text-white/55">
                  {t('known', { count: lineup.entriesCount })}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p className="px-1 text-[12.5px] font-semibold text-white/55">
        {t('footnote')}
      </p>
    </div>
  );
};

export default NationalFinalsTab;
