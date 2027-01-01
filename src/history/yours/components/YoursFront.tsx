'use client';
import { ChevronRight, Flag, Trophy, Tv } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import { browseLink } from '../../components/HistoryFront';
import HistoryLink from '../../components/HistoryLink';
import { HistoryRow } from '../../components/HistoryRow';
import HistorySearchField from '../../components/HistorySearchField';
import SeriesTabs from '../../components/SeriesTabs';
import { byDecade, contestTitle, yearSpan } from '../contests';
import { searchYours, YoursSearchResult } from '../search';
import { entryStats } from '../stats';
import {
  useYours,
  useYoursFan,
  useYoursPath,
  useYoursText,
} from '../yoursContext';

import ContestPicture from './ContestPicture';
import EntryFlagImage from './EntryFlagImage';
import { useOpenOnBoard } from './useOpenOnBoard';
import YoursFilter from './YoursFilter';

import UserAvatar from '@/components/common/UserAvatar';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useIsOffline } from '@/state/connectivityStore';
import type { MyContestResult } from '@/types/myResults';

/** "39 finished contests, 2008 to 2032." */
export const useYoursSummary = () => {
  const t = useYoursText();
  const { entries } = useYours();
  const { contests } = entries;
  const span = yearSpan(contests);
  const count = contests.length;

  if (!span) return t('summary', { count });

  return t('summaryYears', {
    count,
    years:
      span.first === span.last
        ? String(span.first)
        : t('years', { first: String(span.first), last: String(span.last) }),
  });
};

/**
 * Yours' front page (docs/history.md §13): History's front page over the
 * fan's own finished contests, or another fan's public ones (§14).
 */
const YoursFront: React.FC<{
  query: string;
  onQuery: (query: string) => void;
}> = ({ query, onQuery }) => {
  const yoursPath = useYoursPath();
  const t = useYoursText();
  const th = useTranslations('history');
  const { entries, namesOf } = useYours();
  const summary = useYoursSummary();
  const wide = useMediaQuery('(min-width: 576px)');
  const fan = useYoursFan();
  const result = useMemo(
    () => searchYours(entries, query, namesOf),
    [entries, query, namesOf],
  );

  const controls = (
    <div className="flex w-full min-w-0 gap-1.5 2cols:w-auto 2cols:flex-1 2cols:gap-2">
      <YoursFilter className="flex-1 2cols:flex-none" />
      <nav
        aria-label={th('front.browse')}
        className="flex flex-none gap-1.5 2cols:ml-auto 2cols:gap-2"
      >
        <HistoryLink
          to={yoursPath({ page: 'countries' })}
          className={browseLink}
        >
          <Flag
            className="hidden size-4 text-[var(--accent)] 2cols:block"
            aria-hidden
          />
          {th('countries.title')}
        </HistoryLink>
        <HistoryLink to={yoursPath({ page: 'records' })} className={browseLink}>
          <Trophy
            className="hidden size-4 text-[var(--accent)] 2cols:block"
            aria-hidden
          />
          {th('records.title')}
        </HistoryLink>
      </nav>
    </div>
  );
  const heading = (
    <>
      <h2 className="text-[22px] font-extrabold leading-[1.1] tracking-[-0.028em] [overflow-wrap:anywhere] 2cols:text-[28px]">
        {t('title')}
      </h2>
      <p className="mt-1 text-[12.5px] font-semibold text-white/70 2cols:text-[13.5px]">
        {summary}
      </p>
    </>
  );

  return (
    <>
      {fan ? (
        <header className="flex flex-wrap items-center gap-x-3.5 gap-y-3.5">
          <UserAvatar
            user={fan}
            className="size-12 flex-none rounded-full text-[20px] 2cols:size-14"
          />
          <div className="min-w-0 flex-1 2cols:mr-2.5 2cols:flex-none">
            {heading}
          </div>
          {controls}
        </header>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <SeriesTabs value="yours" />
            {controls}
          </div>
          <div className="mt-4 2cols:mt-5">{heading}</div>
        </>
      )}

      <HistorySearchField
        query={query}
        onQuery={onQuery}
        placeholder={t(wide ? 'search' : 'searchShort')}
      />

      {result ? (
        <SearchResults result={result} query={query} />
      ) : (
        <>
          <Newest contest={entries.contests[0]} />
          <Shelves contests={entries.contests} />
        </>
      )}
    </>
  );
};

/** The newest contest as a spread. */
const Newest: React.FC<{ contest: MyContestResult }> = ({ contest }) => {
  const yoursPath = useYoursPath();
  const t = useYoursText();
  const th = useTranslations('history');
  const { entryOf } = useYours();
  const tOffline = useTranslations('offline');
  const { open, opening } = useOpenOnBoard();
  const offline = useIsOffline();
  const title = contestTitle(contest);
  const path = yoursPath({ page: 'contest', id: contest.id });
  const host = contest.host?.name ?? entryOf(contest.hostingCountryCode).name;
  const [first, second] = contest.gfResults;
  const wonLine = !first
    ? ''
    : second && first.code === contest.winnerCode
    ? t('wonAhead', {
        country: entryOf(first.code).name,
        points: first.points,
        margin: Math.round((first.points - second.points) * 100) / 100,
        other: entryOf(second.code).name,
      })
    : `${t('wonWith', {
        country: entryOf(contest.winnerCode).name,
        points:
          contest.gfResults.find((r) => r.code === contest.winnerCode)
            ?.points ?? 0,
      })}.`;
  const board = (label: string) => (
    <button
      type="button"
      onClick={() => void open(contest.id)}
      disabled={offline || opening}
      title={offline ? tOffline('needsConnection') : undefined}
      className="dp-act inline-flex h-[40px] items-center gap-2 rounded-xl px-3.5 text-[13px] font-extrabold leading-none disabled:cursor-not-allowed disabled:opacity-40"
    >
      <Tv className="size-4 text-[var(--accent)]" aria-hidden />
      {label}
    </button>
  );
  const link = (className: string) => (
    <HistoryLink
      to={path}
      className={`dp-cta inline-flex h-[40px] items-center justify-center rounded-xl px-4 text-[13px] font-extrabold uppercase leading-none tracking-[0.01em] ${className}`}
    >
      {th('front.open')}
    </HistoryLink>
  );

  return (
    <section
      aria-label={title}
      className="mt-5 grid grid-cols-[88px_minmax(0,1fr)] gap-3.5 rounded-[14px] border border-white/10 bg-[var(--p-900)] p-3.5 2cols:mt-6 md:grid-cols-[176px_minmax(0,1fr)] md:gap-6 md:p-5 lg:grid-cols-[200px_minmax(0,1fr)_minmax(0,430px)]"
    >
      <HistoryLink to={path} tabIndex={-1} aria-hidden="true">
        <ContestPicture
          contest={contest}
          className="aspect-square w-full rounded-xl"
        />
      </HistoryLink>
      <div className="min-w-0">
        <h3 className="text-[21px] font-extrabold leading-[1.15] tracking-[-0.025em] text-balance [overflow-wrap:anywhere] md:text-[28px]">
          {title}
        </h3>
        <p className="mt-1 text-[12.5px] font-semibold leading-[1.5] text-white/70 md:mt-2 md:text-[13.5px]">
          {t('hostedBy', { country: host })} {wonLine}
        </p>
        <div className="mt-3 hidden flex-wrap gap-2 md:mt-[18px] md:flex">
          {link('')}
          {board(t('openBoard'))}
        </div>
      </div>
      <ol className="col-span-2 flex min-w-0 flex-col gap-[7px] lg:col-span-1">
        {contest.gfResults.slice(0, 5).map((row) => {
          const entry = entryOf(row.code);

          return (
            <li key={row.code}>
              <HistoryLink
                to={yoursPath({
                  page: 'contest',
                  id: contest.id,
                  entry: row.code,
                })}
                className="block min-w-0 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              >
                <HistoryRow
                  code={row.code}
                  name={entry.name}
                  flag={entry.flag}
                  cap={row.points}
                  tone={row.code === contest.winnerCode ? 'douze' : 'jury'}
                />
              </HistoryLink>
            </li>
          );
        })}
      </ol>
      <div className="col-span-2 flex gap-2 md:hidden">
        {link('flex-1')}
        {board(t('openBoardShort'))}
      </div>
    </section>
  );
};

/** Every contest, newest first, a shelf per decade. */
const Shelves: React.FC<{ contests: MyContestResult[] }> = ({ contests }) => {
  const t = useYoursText();
  const th = useTranslations('history');
  const decades = useMemo(() => byDecade(contests), [contests]);

  return (
    <div className="-mx-4 2cols:mx-0">
      {decades.map(([decade, list]) => (
        <section
          key={decade ?? 'none'}
          aria-labelledby={`yours-decade-${decade}`}
        >
          <h3
            id={`yours-decade-${decade}`}
            className="mb-2.5 mt-6 px-4 text-[18px] font-extrabold tracking-[-0.024em] 2cols:mt-[30px] 2cols:px-0 2cols:text-[20px]"
          >
            {decade === null
              ? t('noYear')
              : th('front.decade', { decade: String(decade) })}
          </h3>
          <ul className="flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] 2cols:grid 2cols:snap-none 2cols:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] 2cols:gap-2.5 2cols:overflow-visible 2cols:px-0 [&::-webkit-scrollbar]:hidden">
            {list.map((contest) => (
              <li
                key={contest.id}
                // Hundreds of tiles: those off screen aren't laid out.
                className="w-[142px] flex-none snap-start [contain-intrinsic-size:auto_190px] [content-visibility:auto] 2cols:w-auto"
              >
                <ContestTile contest={contest} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
};

const ContestTile: React.FC<{ contest: MyContestResult }> = ({ contest }) => {
  const yoursPath = useYoursPath();
  const { entryOf } = useYours();
  const winner = entryOf(contest.winnerCode);

  return (
    <HistoryLink
      to={yoursPath({ page: 'contest', id: contest.id })}
      className="flex h-full flex-col overflow-hidden rounded-[14px] border border-white/10 bg-white/[0.06] transition-[background-color,transform] hover:bg-white/[0.11] active:scale-[0.985] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
    >
      <ContestPicture
        contest={contest}
        className="h-[88px] w-full 2cols:h-[100px]"
      />
      <span className="min-w-0 px-3 pt-2.5">
        {contest.year !== undefined && (
          <b className="block text-[15px] font-extrabold leading-[1.2] tracking-[-0.01em]">
            {contest.year}
          </b>
        )}
        <span className="mt-0.5 line-clamp-2 text-[12.5px] font-semibold leading-[1.3] text-white/70 [overflow-wrap:anywhere]">
          {contest.name}
        </span>
      </span>
      <span className="mt-auto flex min-w-0 items-center gap-1.5 px-3 pb-3 pt-[7px] text-[12.5px] font-bold">
        <EntryFlagImage
          entry={winner}
          className="h-3.5 w-5 flex-none rounded-[2px] object-cover"
        />
        <span className="truncate">{winner.name}</span>
      </span>
    </HistoryLink>
  );
};

/** How many contests a search shows before it's narrowed. */
const MAX_CONTESTS = 24;

const SearchResults: React.FC<{
  result: YoursSearchResult;
  query: string;
}> = ({ result, query }) => {
  const yoursPath = useYoursPath();
  const t = useYoursText();
  const th = useTranslations('history');
  const { entries, entryOf } = useYours();
  const { codes, contests } = result;

  if (!codes.length && !contests.length) {
    return (
      <p className="py-8 text-[14px] font-semibold text-white/70">
        {t('nothing', { query: query.trim() })}
      </p>
    );
  }

  const heading = (label: string, count: number) => (
    <h3 className="mb-2.5 mt-6 flex items-baseline gap-2 text-[15px] font-extrabold tracking-[-0.01em]">
      {label}
      <span className="text-[13px] font-semibold text-white/55">{count}</span>
    </h3>
  );

  return (
    <>
      {codes.length > 0 && (
        <section>
          {heading(th('countries.title'), codes.length)}
          <ul className="grid gap-1.5 2cols:grid-cols-2 lg:grid-cols-3">
            {codes.slice(0, 12).map((code) => {
              const stats = entryStats(entries, code);

              return (
                <li key={code} className="min-w-0">
                  <HistoryLink
                    to={yoursPath({ page: 'country', code })}
                    className="flex min-w-0 items-center gap-3 rounded-xl border border-white/10 bg-white/[0.06] px-3.5 py-2.5 transition-colors hover:bg-white/[0.11] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    <EntryFlagImage
                      entry={entryOf(code)}
                      className="h-5 w-[30px] flex-none rounded-[3px] object-cover"
                    />
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-[14.5px] font-extrabold">
                        {entryOf(code).name}
                      </b>
                      <span className="block truncate text-[12.5px] font-semibold text-white/70">
                        {t('entryLine', {
                          contests: stats.participations.length,
                          wins: stats.wins.length,
                        })}
                      </span>
                    </span>
                    <ChevronRight
                      className="size-5 flex-none text-white/55"
                      aria-hidden
                    />
                  </HistoryLink>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {contests.length > 0 && (
        <section>
          {heading(t('contests'), contests.length)}
          <ul className="grid gap-x-6 md:grid-cols-2">
            {contests.slice(0, MAX_CONTESTS).map((contest) => (
              <li key={contest.id} className="min-w-0">
                <HistoryLink
                  to={yoursPath({ page: 'contest', id: contest.id })}
                  className="flex min-w-0 items-center gap-3 rounded-xl py-1.5 transition-colors hover:bg-white/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <ContestPicture
                    contest={contest}
                    className="size-14 rounded-lg"
                  />
                  <span className="min-w-0">
                    <b className="block truncate text-[14.5px] font-extrabold">
                      {contestTitle(contest)}
                    </b>
                    <span className="block truncate text-[12.5px] font-semibold text-white/70">
                      {t('wonWith', {
                        country: entryOf(contest.winnerCode).name,
                        points:
                          contest.gfResults.find(
                            (r) => r.code === contest.winnerCode,
                          )?.points ?? 0,
                      })}
                    </span>
                  </span>
                </HistoryLink>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
};

export default YoursFront;
