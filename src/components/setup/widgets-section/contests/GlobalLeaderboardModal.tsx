'use client';

import { Search } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import React, { useCallback, useMemo, useState } from 'react';

import { finalsForWinRate, leadOf, realWinnersOf } from './leaderboardLead';

import { usePublicLeaderboardQuery } from '@/api/contests';
import Button from '@/components/common/Button';
import { Checkbox } from '@/components/common/Checkbox';
import CustomSelect, {
  type Option,
} from '@/components/common/customSelect/CustomSelect';
import FramedModal from '@/components/common/Modal/FramedModal';
import CountryTable, {
  CountryTableColumn,
} from '@/components/leaderboard/CountryTable';
import { QueryNotice } from '@/components/offline/OfflineNotice';
import { EUROVISION_COUNTRIES } from '@/data/countries/common-countries';
import { getCanonicalCountry } from '@/data/countries/entryOverrides';
import { plainSpaces } from '@/helpers/plainSpaces';
import { joinWords } from '@/history/languages';
import { countryNamesOf } from '@/history/names';
import { openHistory } from '@/history/navigation';
import { historyPath } from '@/history/route';
import { canonicalRoute } from '@/history/routeExists';
import { foldText } from '@/history/search';
import { useEditionsIndex } from '@/history/useHistoryData';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useNumberFormat } from '@/hooks/useNumberFormat';
import { useQueryView } from '@/hooks/useQueryView';
import { languageTag } from '@/i18n/catalog';
import type { PublicLeaderboardRow } from '@/types/publicLeaderboard';

const FIRST_EUROVISION_YEAR = 1956;
/** Fans set contests in years of their own; the server takes any whole one. */
const MAX_YEAR = 10_000;
const ALL_YEARS = 'global';
const EUROVISION = new Set(EUROVISION_COUNTRIES.map((c) => c.code));

type Scope = typeof ALL_YEARS | number;

/** A year typed in, or null. */
const yearIn = (text: string): number | null => {
  const typed = text.trim();
  const year = Number(typed);

  return /^\d{1,5}$/.test(typed) && year <= MAX_YEAR ? year : null;
};

interface GlobalLeaderboardModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Which countries win everyone's contests (docs/design/screens/libraries.md,
 * "Country leaderboard"), from Contests → Community. A country opens its page
 * in History, over this window.
 */
const GlobalLeaderboardModal: React.FC<GlobalLeaderboardModalProps> = ({
  isOpen,
  onClose,
}) => {
  const t = useTranslations('widgets.contests.leaderboard');

  return (
    <FramedModal
      isOpen={isOpen}
      onClose={onClose}
      title={t('title')}
      overlayClassName="!z-[1003]"
      withBlur
      bodyScrolls={false}
      widthClassName="2cols:!w-[min(100%,900px)] 2cols:!max-w-[900px]"
      heightClassName="2cols:!h-[calc(100dvh-170px)] 2cols:!max-h-[740px] 2cols:!min-h-[440px]"
    >
      <Leaderboard />
    </FramedModal>
  );
};

/** The window's body: it mounts when the window opens. */
const Leaderboard: React.FC = () => {
  const translate = useTranslations('widgets.contests.leaderboard');
  const t = useCallback(
    (key: string, values?: Record<string, string | number>) =>
      plainSpaces(translate(key as never, values as never)),
    [translate],
  );
  const locale = useLocale();
  const { percent, whole } = useNumberFormat();
  const wide = useMediaQuery('(min-width: 576px)');
  const [scope, setScope] = useState<Scope>(ALL_YEARS);
  const [query, setQuery] = useState('');
  const [onlyEurovision, setOnlyEurovision] = useState(false);
  const [sortKey, setSortKey] = useState('wins');

  const leaderboard = usePublicLeaderboardQuery({ year: scope });
  const { data } = leaderboard;
  const view = useQueryView(leaderboard);
  // Which countries have a page in History, and who really won.
  const { state: history } = useEditionsIndex();
  const index = history.status === 'ready' ? history.index : null;

  const contestCount = data?.contestCount ?? 0;
  const minFinals = finalsForWinRate(contestCount);
  // While another year loads the table is still the last one's.
  const year = data?.year ?? null;

  const rows = useMemo(
    () =>
      (data?.rows ?? [])
        .filter((row) => !onlyEurovision || EUROVISION.has(row.code))
        // Built-in names: the leaderboard spans contests.
        .map((row) => ({
          row,
          entry: {
            code: row.code,
            name: getCanonicalCountry(row.code)?.name ?? row.code,
          },
        })),
    [data, onlyEurovision],
  );
  const needle = foldText(query);
  const shown = useMemo(
    () =>
      needle
        ? rows.filter(({ row }) =>
            countryNamesOf(row.code).some((name) =>
              foldText(name).includes(needle),
            ),
          )
        : rows,
    [rows, needle],
  );

  const columns = useMemo(
    (): CountryTableColumn<PublicLeaderboardRow>[] => [
      {
        key: 'wins',
        label: t('wins'),
        value: (row) => row.wins,
        format: whole,
      },
      {
        key: 'winRate',
        label: t('winRate'),
        value: (row) => (row.finals >= minFinals ? row.winRate : null),
        format: percent,
      },
      {
        key: 'podiums',
        label: t('top3'),
        value: (row) => row.podiums,
        format: whole,
      },
      {
        key: 'top10',
        label: t('top10'),
        value: (row) => row.top10,
        format: whole,
      },
      {
        key: 'finals',
        label: t('finals'),
        value: (row) => row.finals,
        format: whole,
      },
      {
        key: 'contests',
        label: t('contests'),
        value: (row) => row.participations,
        format: whole,
      },
    ],
    [t, whole, percent, minFinals],
  );

  const withPage = useMemo(
    () => new Set(index?.entries.map((entry) => entry.code)),
    [index],
  );
  const hrefOf = (code: string) =>
    index && withPage.has(code)
      ? historyPath(canonicalRoute({ kind: 'country', code }, index))
      : null;

  const lead = useMemo(() => {
    const top = leadOf(rows.map(({ row }) => row));

    if (!top) return '';
    const nameOf = (code: string) => getCanonicalCountry(code)?.name ?? code;
    const names = (codes: string[]) => joinWords(codes.map(nameOf), locale);
    const said =
      top.codes.length > 1
        ? t(year === null ? 'levelAll' : 'levelYear', {
            countries: names(top.codes),
            wins: top.wins,
            count: contestCount,
            year: String(year),
          })
        : t(year === null ? 'leadAll' : 'leadYear', {
            country: names(top.codes),
            wins: top.wins,
            count: contestCount,
            year: String(year),
          });
    const real = index && year !== null ? realWinnersOf(index, year) : [];

    if (!real.length) return said;
    const isSame =
      real.length === 1 && top.codes.length === 1 && real[0] === top.codes[0];

    return `${said} ${
      isSame ? t('realSame') : t('realOther', { country: names(real) })
    }`;
  }, [rows, year, contestCount, index, locale, t]);

  const updated = useMemo(() => {
    if (!data?.computedAt) return '';

    return plainSpaces(
      new Intl.DateTimeFormat(languageTag(locale), {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
      }).format(new Date(data.computedAt)),
    );
  }, [data?.computedAt, locale]);

  const years = useMemo((): Option[] => {
    const known: number[] = [];

    for (
      let y = new Date().getFullYear() + 1;
      y >= FIRST_EUROVISION_YEAR;
      y -= 1
    ) {
      known.push(y);
    }

    return [
      { label: t('allYears'), value: ALL_YEARS },
      ...(scope !== ALL_YEARS && !known.includes(scope)
        ? [{ label: String(scope), value: String(scope) }]
        : []),
      ...known.map((y) => ({ label: String(y), value: String(y) })),
    ];
  }, [scope, t]);

  const showYear = (next: number, close?: () => void) => (
    <Button
      variant="surface"
      size="sm"
      onClick={() => {
        setScope(next);
        setQuery('');
        close?.();
      }}
    >
      {t('showYear', { year: String(next) })}
    </Button>
  );
  const typedYear = yearIn(query);

  return (
    <div className="narrow-scrollbar min-h-0 flex-1 overflow-auto overscroll-contain [container-type:inline-size]">
      {/* As wide as the table; what isn't the table stays at the left. */}
      <div className="flex min-h-full w-max min-w-full flex-col">
        <div className="sticky left-0 w-[100cqw] px-4 pb-1 pt-4 2cols:px-[22px] 2cols:pt-5">
          <div className="flex gap-2">
            <label className="dp-lib-search flex min-h-[52px] min-w-0 flex-1 items-center rounded-xl">
              <Search
                className="ml-3.5 size-[18px] flex-none text-[var(--accent)]"
                aria-hidden="true"
              />
              <input
                type="text"
                role="searchbox"
                autoComplete="off"
                spellCheck={false}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={wide ? t('search') : t('country')}
                aria-label={t('search')}
                className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-[16px] font-semibold text-white outline-none placeholder:text-white/55"
              />
            </label>
            <CustomSelect
              label={t('year')}
              className="w-[140px] flex-none 2cols:w-[190px]"
              options={years}
              value={String(scope)}
              onChange={(value) =>
                setScope(value === ALL_YEARS ? ALL_YEARS : Number(value))
              }
              withIndicator={false}
              emptyFilterContent={({ searchText, close }) => {
                const typed = yearIn(searchText);

                return typed === null ? null : (
                  <div className="p-2">{showYear(typed, close)}</div>
                );
              }}
            />
          </div>

          {data && contestCount > 0 && (
            <>
              {(lead || leaderboard.isPlaceholderData) && (
                <p
                  className="mt-4 max-w-[60ch] text-[16px] font-extrabold leading-[1.35] tracking-[-0.015em] 2cols:text-[18px]"
                  aria-live="polite"
                >
                  {/* A year nobody asked for lately is counted on the spot. */}
                  {!leaderboard.isPlaceholderData
                    ? lead
                    : scope === ALL_YEARS
                    ? t('countingAll')
                    : t('countingYear', { year: String(scope) })}
                </p>
              )}
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-6">
                <p className="text-[12.5px] font-semibold leading-[1.5] text-white/70">
                  {t('about')} {t('updated', { time: updated })}
                </p>
                <Checkbox
                  id="only-eurovision-countries"
                  label={t('onlyEurovisionCountries')}
                  checked={onlyEurovision}
                  onChange={(event) => setOnlyEurovision(event.target.checked)}
                />
              </div>
              {sortKey === 'winRate' && (
                <p className="text-[12.5px] font-semibold leading-[1.5] text-white/70">
                  {t('winRateWhy', { count: minFinals })}
                </p>
              )}
            </>
          )}
        </div>

        {view !== 'ready' ? (
          <QueryNotice
            view={view}
            onRetry={() => void leaderboard.refetch()}
            className="sticky left-0 w-[100cqw] py-8"
          />
        ) : shown.length > 0 ? (
          <div
            className={`px-4 pb-6 transition-opacity 2cols:px-[22px] ${
              leaderboard.isPlaceholderData ? 'opacity-50' : ''
            }`}
            aria-busy={leaderboard.isPlaceholderData}
          >
            <CountryTable
              rows={shown}
              columns={columns}
              hrefOf={hrefOf}
              onOpen={(href) => openHistory(href)}
              onSort={setSortKey}
              background="var(--p-950)"
              stickyHeader
            />
          </div>
        ) : (
          <div className="sticky left-0 flex w-[100cqw] flex-col items-start gap-3 px-4 py-6 text-[14px] font-semibold text-white/70 2cols:px-[22px]">
            <p>
              {contestCount > 0
                ? t('nothing', {
                    query: query.trim() || t('onlyEurovisionCountries'),
                  })
                : t('noContests', { year: String(year) })}
            </p>
            {contestCount === 0 ? (
              <Button
                variant="surface"
                size="sm"
                onClick={() => setScope(ALL_YEARS)}
              >
                {t('allYears')}
              </Button>
            ) : (
              typedYear !== null && showYear(typedYear)
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default GlobalLeaderboardModal;
