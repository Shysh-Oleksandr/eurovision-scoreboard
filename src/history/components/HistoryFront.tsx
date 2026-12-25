'use client';
import { Flag, Play, Search, Trophy, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useMemo, useRef } from 'react';

import {
  EditionSeries,
  EditionsIndex,
  EditionSummary,
  entryCodeOf,
  entrySegmentOf,
} from '../editionsData';
import { countryNameIn } from '../names';
import { pushHistoryPath } from '../navigation';
import { historyPath } from '../route';
import { prepareSearch, searchHistory } from '../search';
import { useEdition, useFormatDate } from '../useHistoryData';

import EditionLogo from './EditionLogo';
import HistoryLink from './HistoryLink';
import { HistoryRow } from './HistoryRow';
import HistorySearchResults from './HistorySearchResults';
import OnThisDay from './OnThisDay';
import { useHistoryReplay } from './useHistoryReplay';

import { getFlagPath } from '@/helpers/getFlagPath';
import { useMediaQuery } from '@/hooks/useMediaQuery';

const browseLink =
  'inline-flex h-[38px] min-w-0 items-center gap-2 whitespace-nowrap rounded-xl border border-white/10 bg-white/[0.06] px-2.5 text-[13px] font-bold transition-colors hover:bg-white/[0.11] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent 2cols:px-3.5';

interface HistoryFrontProps {
  series: EditionSeries;
  index: EditionsIndex;
  query: string;
  onQuery: (query: string) => void;
}

/**
 * History's front page (.scratch/history/spec.md §5, mock state 1): the
 * series switch, search first, then the latest edition as proof of what a
 * page holds, then every edition on decade shelves.
 */
const HistoryFront: React.FC<HistoryFrontProps> = ({
  series,
  index,
  query,
  onQuery,
}) => {
  const t = useTranslations('history');
  const prepared = useMemo(() => prepareSearch(index), [index]);
  const result = useMemo(
    () => searchHistory(prepared, query),
    [prepared, query],
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const wide = useMediaQuery('(min-width: 576px)');
  const placeholder = t(
    wide ? 'front.searchPlaceholder' : 'front.searchPlaceholderShort',
  );

  // "/" puts the cursor in the search field (not while typing elsewhere).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;

      if (
        target &&
        (target.isContentEditable ||
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      ) {
        return;
      }
      event.preventDefault();
      inputRef.current?.focus();
    };

    window.addEventListener('keydown', onKey);

    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <div className="flex items-center gap-2">
        <div
          role="tablist"
          aria-label={t('front.seriesSwitch')}
          className="dp-sim-seg inline-flex flex-none gap-0.5 rounded-xl p-[3px]"
        >
          {(['esc', 'jesc'] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={s === series}
              onClick={() =>
                pushHistoryPath(historyPath({ kind: 'front', series: s }))
              }
              className={`${
                s === series ? 'is-on' : 'text-white/70 hover:text-white'
              } h-[34px] whitespace-nowrap rounded-[9px] px-3.5 text-[13px] font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent`}
            >
              {t(`seriesTab.${s}`)}
            </button>
          ))}
        </div>
        <nav
          aria-label={t('front.browse')}
          className="ml-auto flex min-w-0 gap-1.5 2cols:gap-2"
        >
          <HistoryLink
            to={historyPath({ kind: 'countries' })}
            className={browseLink}
          >
            <Flag
              className="hidden size-4 text-[var(--accent)] 2cols:block"
              aria-hidden
            />
            {t('countries.title')}
          </HistoryLink>
          <HistoryLink
            to={historyPath({ kind: 'records', series })}
            className={browseLink}
          >
            <Trophy
              className="hidden size-4 text-[var(--accent)] 2cols:block"
              aria-hidden
            />
            {t('records.title')}
          </HistoryLink>
        </nav>
      </div>

      <div className="dp-lib-search mt-3 flex h-[50px] min-w-0 items-center rounded-xl 2cols:h-[60px] 2cols:rounded-[14px]">
        <Search
          className="ml-3.5 size-5 flex-none text-[var(--accent)] 2cols:ml-[18px] 2cols:size-[22px]"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="text"
          role="searchbox"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="h-full min-w-0 flex-1 bg-transparent px-3 text-[16px] font-semibold text-white outline-none placeholder:text-white/55 2cols:text-[17px]"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              onQuery('');
              inputRef.current?.focus();
            }}
            aria-label={t('front.clearSearch')}
            className="mr-1.5 grid size-9 flex-none place-items-center rounded-lg text-white/60 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          >
            <X className="size-[18px]" aria-hidden="true" />
          </button>
        ) : (
          <kbd className="mr-4 hidden rounded-[7px] border border-white/15 px-[7px] py-[3px] font-[inherit] text-[12px] font-bold text-white/55 md:block">
            /
          </kbd>
        )}
      </div>

      {result ? (
        <HistorySearchResults result={result} query={query} />
      ) : (
        <>
          <OnThisDay index={index} />
          <LatestEdition series={series} index={index} />
          <DecadeShelves series={series} index={index} />
        </>
      )}
    </>
  );
};

/** The newest edition of the series as a spread. */
const LatestEdition: React.FC<{
  series: EditionSeries;
  index: EditionsIndex;
}> = ({ series, index }) => {
  const t = useTranslations('history');
  const formatDate = useFormatDate();
  const summary = [...index.editions]
    .reverse()
    .find((e) => e.series === series && !e.cancelled);
  const state = useEdition(series, summary?.year ?? null);
  const { canReplay, replay } = useHistoryReplay();

  if (!summary) return null;

  const edition = state.status === 'ready' ? state.edition : null;
  const final = edition?.rounds.find((round) => round.stage === 'GF');
  const top = final
    ? [...final.results]
        .filter((r) => r.place !== undefined)
        .sort((a, b) => (a.place ?? 0) - (b.place ?? 0))
        .slice(0, 5)
    : [];
  const entryOf = (id: string) => edition?.entries.find((e) => e.id === id);
  const winner = top[0] ? entryOf(top[0].id) : undefined;
  const title = t('editionTitle', {
    series: t(`series.${series}`),
    year: summary.year,
  });
  const path = historyPath({ kind: 'edition', series, year: summary.year });

  return (
    <section
      aria-label={title}
      className="mt-5 grid grid-cols-[88px_minmax(0,1fr)] gap-3.5 rounded-[14px] border border-white/10 bg-[var(--p-900)] p-3.5 2cols:mt-6 md:grid-cols-[176px_minmax(0,1fr)] md:gap-6 md:p-5 lg:grid-cols-[200px_minmax(0,1fr)_minmax(0,430px)]"
    >
      <HistoryLink to={path} tabIndex={-1} aria-hidden="true">
        <EditionLogo
          series={series}
          year={summary.year}
          size="l"
          city={summary.city}
          alt=""
          className="aspect-square w-full"
        />
      </HistoryLink>
      <div className="min-w-0">
        <h2 className="text-[21px] font-extrabold leading-[1.15] tracking-[-0.025em] text-balance md:text-[28px]">
          {title}
        </h2>
        <p className="mt-1 text-[12.5px] font-semibold leading-[1.5] text-white/70 md:mt-2 md:text-[13.5px]">
          {[
            summary.arena,
            summary.city,
            countryNameIn(summary.host, summary.year),
          ]
            .filter(Boolean)
            .join(', ')}
          . {t('front.finalOn', { date: formatDate(summary.date) })}
          {winner && top[0]
            ? ` ${t('front.won', {
                country: countryNameIn(winner.code, summary.year),
                points: top[0].points ?? 0,
              })}`
            : ''}
        </p>
        <div className="mt-3 hidden flex-wrap gap-2 md:mt-[18px] md:flex">
          <HistoryLink
            to={path}
            className="dp-cta inline-flex h-10 items-center rounded-xl px-4 text-[13px] font-extrabold uppercase leading-none tracking-[0.01em]"
          >
            {t('front.open')}
          </HistoryLink>
          {series === 'esc' && canReplay(summary.year) && (
            <button
              type="button"
              onClick={() => replay(summary.year)}
              className="dp-act inline-flex h-10 items-center gap-2 rounded-xl px-3.5 text-[13px] font-extrabold leading-none"
            >
              <Play className="size-4 text-[var(--accent)]" aria-hidden />
              {t('front.replay')}
            </button>
          )}
        </div>
      </div>
      <ol className="col-span-2 flex min-w-0 flex-col gap-[7px] lg:col-span-1">
        {top.map((result) => {
          const entry = entryOf(result.id);

          if (!entry) return null;

          return (
            <li
              key={result.id}
              className="grid min-w-0 grid-cols-1 items-center gap-x-3 gap-y-0.5 md:grid-cols-[minmax(0,236px)_minmax(0,1fr)] lg:grid-cols-1 xl:grid-cols-[minmax(0,236px)_minmax(0,1fr)]"
            >
              <HistoryLink
                to={historyPath({
                  kind: 'edition',
                  series,
                  year: summary.year,
                  entry: entrySegmentOf(entry.id),
                })}
                className="min-w-0 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              >
                <HistoryRow
                  code={entry.code}
                  name={countryNameIn(entry.code, summary.year)}
                  cap={result.points}
                  tone={result.place === 1 ? 'douze' : 'jury'}
                />
              </HistoryLink>
              <span className="min-w-0 truncate pl-3.5 text-[12px] font-semibold text-white/70 md:pl-0 md:text-[12.5px] lg:pl-3.5 xl:pl-0">
                <b className="font-bold text-white">{entry.artist}</b>,{' '}
                {entry.song}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="col-span-2 flex gap-2 md:hidden">
        <HistoryLink
          to={path}
          className="dp-cta inline-flex h-10 flex-1 items-center justify-center rounded-xl px-4 text-[13px] font-extrabold uppercase leading-none tracking-[0.01em]"
        >
          {t('front.open')}
        </HistoryLink>
        {series === 'esc' && canReplay(summary.year) && (
          <button
            type="button"
            onClick={() => replay(summary.year)}
            className="dp-act inline-flex h-10 items-center gap-2 rounded-xl px-3.5 text-[13px] font-extrabold leading-none"
          >
            <Play className="size-4 text-[var(--accent)]" aria-hidden />
            {t('front.replayShort')}
          </button>
        )}
      </div>
    </section>
  );
};

/** Every edition of the series, newest first, a shelf per decade. */
const DecadeShelves: React.FC<{
  series: EditionSeries;
  index: EditionsIndex;
}> = ({ series, index }) => {
  const t = useTranslations('history');
  const decades = useMemo(() => {
    const groups = new Map<number, EditionSummary[]>();

    [...index.editions]
      .filter((e) => e.series === series)
      .reverse()
      .forEach((edition) => {
        const decade = Math.floor(edition.year / 10) * 10;

        groups.set(decade, [...(groups.get(decade) ?? []), edition]);
      });

    return [...groups.entries()];
  }, [index, series]);

  return (
    <div className="-mx-4 2cols:mx-0">
      {decades.map(([decade, editions]) => (
        <section key={decade} aria-labelledby={`history-decade-${decade}`}>
          <h3
            id={`history-decade-${decade}`}
            className="mb-2.5 mt-6 px-4 text-[18px] font-extrabold tracking-[-0.024em] 2cols:mt-[30px] 2cols:px-0 2cols:text-[20px]"
          >
            {t('front.decade', { decade: String(decade) })}
          </h3>
          <ul className="flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] 2cols:grid 2cols:snap-none 2cols:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] 2cols:gap-2.5 2cols:overflow-visible 2cols:px-0 [&::-webkit-scrollbar]:hidden">
            {editions.map((edition) => (
              <li
                key={edition.year}
                className="w-[142px] flex-none snap-start 2cols:w-auto"
              >
                <EditionTile edition={edition} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
};

const EditionTile: React.FC<{ edition: EditionSummary }> = ({ edition }) => {
  const t = useTranslations('history');
  const winners = edition.winners.map(entryCodeOf);
  const title = t('editionTitle', {
    series: t(`series.${edition.series}`),
    year: edition.year,
  });

  return (
    <HistoryLink
      to={historyPath({
        kind: 'edition',
        series: edition.series,
        year: edition.year,
      })}
      aria-label={title}
      className="flex h-full flex-col overflow-hidden rounded-[14px] border border-white/10 bg-white/[0.06] transition-[background-color,transform] hover:bg-white/[0.11] active:scale-[0.985] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
    >
      <EditionLogo
        series={edition.series}
        year={edition.year}
        size="s"
        city={edition.city}
        alt=""
        lazy
        className="h-[88px] w-full p-1.5 2cols:h-[100px]"
      />
      <span className="flex min-w-0 items-baseline gap-[7px] px-3 pt-2.5">
        <b className="text-[15px] font-extrabold tracking-[-0.01em]">
          {edition.year}
        </b>
        <span className="truncate text-[12.5px] font-semibold text-white/70">
          {edition.cancelled ? t('front.cancelled') : edition.city}
        </span>
      </span>
      <span className="flex min-w-0 items-center gap-1.5 px-3 pb-3 pt-[5px] text-[12.5px] font-bold">
        {winners.length > 1 ? (
          <span
            className="flex gap-[3px]"
            title={t('front.winners', { count: winners.length })}
          >
            {winners.map((code) => (
              <img
                key={code}
                src={getFlagPath(code)}
                alt={countryNameIn(code, edition.year)}
                className="h-3.5 w-5 flex-none rounded-[2px] object-cover"
              />
            ))}
          </span>
        ) : winners.length === 1 ? (
          <>
            <img
              src={getFlagPath(winners[0])}
              alt=""
              className="h-3.5 w-5 flex-none rounded-[2px] object-cover"
            />
            <span className="truncate">
              {countryNameIn(winners[0], edition.year)}
            </span>
          </>
        ) : (
          <span className="font-semibold text-white/55">
            {t('front.noContest')}
          </span>
        )}
      </span>
    </HistoryLink>
  );
};

export default HistoryFront;
