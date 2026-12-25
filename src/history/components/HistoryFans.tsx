'use client';
import { useLocale, useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import {
  EditionEntry,
  EditionFile,
  EditionSeries,
  entrySegmentOf,
} from '../editionsData';
import { FANS_MIN_CONTESTS, hasFansNumbers } from '../fans';
import { countryNameIn } from '../names';
import { historyPath } from '../route';
import { competitionRanks } from '../stats/votesView';

import HistoryLink from './HistoryLink';
import { HistoryRow, PlaceBadge } from './HistoryRow';

import { EditionEntryStats, useEditionEntryStatsQuery } from '@/api/contests';
import { QueryNotice } from '@/components/offline/OfflineNotice';
import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';
import { useQueryView } from '@/hooks/useQueryView';
import { languageTag } from '@/i18n/catalog';

/**
 * Fans vs reality (.scratch/history/spec-v2.md §7.3, mock state 6): how an
 * edition's entries did in fans' contests built from its lineup, next to
 * the real result. From the backend, recomputed daily; nothing offline.
 */

const useEditionFans = (series: EditionSeries, year: number, on = true) => {
  const query = useEditionEntryStatsQuery({
    type: series,
    year,
    enabled: on && hasFansNumbers(series, year),
  });

  return { query, view: useQueryView(query) };
};

const enough = (stats: EditionEntryStats | undefined) =>
  !!stats && stats.finals >= FANS_MIN_CONTESTS && stats.avgFinalPlace !== null;

const useNumbers = () => {
  const locale = languageTag(useLocale());

  return useMemo(
    () => ({
      decimal: new Intl.NumberFormat(locale, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
      count: new Intl.NumberFormat(locale),
      percent: (part: number, whole: number) =>
        whole ? Math.round((part / whole) * 100) : 0,
    }),
    [locale],
  );
};

/** The entry view's line under the real result. */
export const FansLine: React.FC<{
  edition: EditionFile;
  entry: EditionEntry;
}> = ({ edition, entry }) => {
  const t = useTranslations('history');
  const { decimal, count, percent } = useNumbers();
  const { query, view } = useEditionFans(edition.series, edition.year);

  if (!hasFansNumbers(edition.series, edition.year)) return null;
  if (view === 'loading') return null;

  const frame =
    'rounded-xl border border-white/10 bg-white/[0.06] px-3.5 py-3 text-[13px] font-semibold leading-[1.5] text-white/70';

  if (view !== 'ready' || !query.data) {
    return (
      <p className={frame}>
        <b className="block font-extrabold text-white">{t('fans.title')}</b>
        {t(view === 'offline' ? 'fans.offline' : 'fans.failed')}
      </p>
    );
  }

  const stats = query.data.entries.find((e) => e.code === entry.code);

  return (
    <p className={frame}>
      <b className="block font-extrabold text-white">{t('fans.title')}</b>
      {stats && enough(stats)
        ? t(stats.semiFinals > 0 ? 'fans.lineSemi' : 'fans.line', {
            average: decimal.format(stats.avgFinalPlace ?? 0),
            qualified: percent(stats.qualified, stats.semiFinals),
            won: percent(stats.wins, stats.contests),
            contests: count.format(stats.contests),
          })
        : t('fans.notEnough')}
    </p>
  );
};

/** The edition page's Fans view: the final's entries by fans' average place. */
export const FansView: React.FC<{
  edition: EditionFile;
  entry?: string;
  editionPath: string;
}> = ({ edition, entry, editionPath }) => {
  const t = useTranslations('history');
  const look = useBoardRowLook();
  const { decimal, count, percent } = useNumbers();
  const { query, view } = useEditionFans(edition.series, edition.year);
  const final = edition.rounds.find((r) => r.stage === 'GF');
  const entryById = useMemo(
    () => new Map(edition.entries.map((e) => [e.id, e])),
    [edition],
  );

  if (view !== 'ready' || !query.data || !final) {
    return view === 'ready' ? null : (
      <QueryNotice
        view={view}
        onRetry={() => query.refetch()}
        offlineMessage={t('fans.offline')}
      />
    );
  }

  const byCode = new Map(query.data.entries.map((e) => [e.code, e]));
  const rows = final.results
    .map((result) => {
      const item = entryById.get(result.id);

      return item ? { result, item, stats: byCode.get(item.code) } : null;
    })
    .filter((row): row is NonNullable<typeof row> => !!row);
  const ranked = rows
    .filter((row) => enough(row.stats))
    .sort(
      (a, b) =>
        (a.stats?.avgFinalPlace ?? 0) - (b.stats?.avgFinalPlace ?? 0) ||
        (a.result.place ?? 0) - (b.result.place ?? 0),
    );
  const rest = rows
    .filter((row) => !enough(row.stats))
    .sort((a, b) => (a.result.place ?? 0) - (b.result.place ?? 0));
  const ranks = competitionRanks(
    ranked,
    (row) => row.stats?.avgFinalPlace ?? 0,
  );
  const columns = 'md:grid-cols-[28px_minmax(0,260px)_minmax(0,1fr)_76px_76px]';

  return (
    <div className="mt-3">
      <p className="mb-3 text-[12.5px] font-semibold leading-[1.5] text-white/55">
        {t('fans.viewNote', { count: count.format(query.data.contestCount) })}
      </p>
      <div
        className={`hidden gap-3 pb-1.5 text-[12px] font-bold text-white/55 md:grid ${columns}`}
        aria-hidden
      >
        <span />
        <span>{t('fans.columns.country')}</span>
        <span>{t('edition.columns.song')}</span>
        <span className="text-right">{t('fans.columns.real')}</span>
        <span className="text-right">{t('fans.columns.won')}</span>
      </div>
      <ol className="flex flex-col gap-1 md:gap-1.5">
        {[...ranked, ...rest].map((row, i) => {
          const { result, item, stats } = row;
          const isRanked = i < ranked.length;
          const segment = entrySegmentOf(item.id);

          return (
            <li key={item.id}>
              <HistoryLink
                to={historyPath({
                  kind: 'edition',
                  series: edition.series,
                  year: edition.year,
                  entry: segment,
                })}
                replace={!!entry}
                over={editionPath}
                aria-current={entry === segment ? 'page' : undefined}
                className={`group grid grid-cols-[28px_minmax(0,1fr)_54px] items-center gap-x-2.5 gap-y-0.5 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent md:gap-x-3 ${columns}`}
              >
                <PlaceBadge look={look}>{isRanked ? ranks[i] : ''}</PlaceBadge>
                <HistoryRow
                  code={item.code}
                  name={countryNameIn(item.code, edition.year)}
                  cap={
                    isRanked ? decimal.format(stats?.avgFinalPlace ?? 0) : '–'
                  }
                  selected={entry === segment}
                  look={look}
                  className="transition-[box-shadow,transform] group-hover:-translate-y-px group-hover:shadow-[0_2px_8px_rgb(0_0_0/25%)]"
                />
                <span
                  className={`dp-scoreboard-font grid h-[26px] place-items-center justify-self-end ${
                    look.rounded ? 'rounded-full' : 'rounded-[3px]'
                  } w-[54px] text-[11.5px] font-extrabold tabular-nums md:col-start-4 md:row-start-1 ${
                    result.place === 1
                      ? 'bg-countryItem-douzePointsBg text-countryItem-douzePointsText'
                      : 'bg-countryItem-juryPointsBg text-countryItem-juryPointsText'
                  }`}
                  aria-label={t('fans.columns.real')}
                >
                  {result.place !== undefined
                    ? t('country.place', { place: result.place })
                    : '–'}
                </span>
                <span className="col-start-2 min-w-0 truncate pl-3.5 text-[12px] font-semibold text-white/70 md:col-start-3 md:row-start-1 md:pl-0 md:text-[12.5px]">
                  <b className="font-bold text-white">{item.artist}</b>,{' '}
                  {item.song}
                </span>
                <span className="hidden text-right text-[13px] font-bold tabular-nums text-white/70 md:col-start-5 md:row-start-1 md:block">
                  {isRanked && stats
                    ? t('fans.percent', {
                        value: percent(stats.wins, stats.contests),
                      })
                    : ''}
                </span>
              </HistoryLink>
            </li>
          );
        })}
      </ol>
      {rest.length > 0 && (
        <p className="mt-3 text-[12px] font-semibold text-white/55">
          {t('fans.restNote', { count: FANS_MIN_CONTESTS })}
        </p>
      )}
    </div>
  );
};
