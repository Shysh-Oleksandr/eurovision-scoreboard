'use client';
import { useLocale, useTranslations } from 'next-intl';
import React, { useMemo, useState } from 'react';

import { usePageFrame } from '../../components/historyFrame';
import HistoryLink from '../../components/HistoryLink';
import { usePageImage } from '../../components/historyShare';
import { joinWords } from '../../languages';
import { LEGEND } from '../../stripLook';
import { ALL_CONTESTS, byDecade, contestTitle } from '../contests';
import { entryStats, Participation, YoursEntryStats } from '../stats';
import { useYours, useYoursPath, useYoursText } from '../yoursContext';

import ContestStrip, { ContestCell, useStripCells } from './ContestStrip';
import EntryFlagImage from './EntryFlagImage';
import YoursFilter from './YoursFilter';

import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';
import { buildCountryDesign } from '@/graphics/templates/history';
import { useNumberFormat } from '@/hooks/useNumberFormat';
import type { BaseCountry } from '@/models';
import type { ShareImageAspectRatio } from '@/state/generalStore';
import type { MyContestResult } from '@/types/myResults';

/** The filter's name as a share image says it: the group's, or "My contests". */
export const useShareScope = () => {
  const t = useYoursText();
  const { filter, options, filterLabel } = useYours();
  const current = options.find((option) => option.value === filter);

  return !current || current.kind === 'all'
    ? t('share.mine')
    : current.kind === 'group'
    ? filterLabel(current)
    : `${t('share.mine')}, ${filterLabel(current)}`;
};

const useEntryImage = (
  entry: BaseCountry,
  stats: YoursEntryStats,
  cells: ContestCell[],
) => {
  const t = useYoursText();
  const th = useTranslations('history');
  const locale = useLocale();
  const scope = useShareScope();

  return useMemo(() => {
    if (!stats.participations.length) return null;
    const { wins, best } = stats;
    const lastWin = wins[0]?.contest.year;
    const third = wins.length
      ? lastWin === undefined
        ? ''
        : th('share.lastWin', { count: wins.length, year: String(lastWin) })
      : best
      ? th('share.bestPlace', {
          place: th('country.place', { place: best.place }),
          when:
            best.in.length > 3 || best.in.some((p) => p.year === undefined)
              ? th('country.numbers.times', { count: best.in.length })
              : joinWords(
                  [...best.in].reverse().map((p) => String(p.year)),
                  locale,
                ),
        })
      : '';
    const input = {
      code: entry.code,
      flag: entry.flag,
      name: entry.name,
      contest: scope,
      numbers: [
        t('share.contests', { count: stats.participations.length }),
        th('share.wins', { count: wins.length }),
        third,
      ].filter(Boolean),
      cells: cells.map(({ contest, kind, place }) => ({
        year: contest.year ?? 0,
        kind,
        place,
      })),
      rows: byDecade(cells.map((cell) => cell.contest)).map(
        ([decade, contests]) => ({
          label:
            decade === null
              ? '–'
              : th('country.strip.decade', { decade: String(decade) }),
          count: contests.length,
        }),
      ),
      decadeLabels: [],
      dqLabel: th('edition.dq'),
      legend: LEGEND.filter(
        (kind) => kind !== 'absent' && cells.some((cell) => cell.kind === kind),
      ).map((kind) => ({ kind, label: th(`country.strip.${kind}`) })),
    };

    return {
      name: entry.name,
      design: (aspectRatio: ShareImageAspectRatio) =>
        buildCountryDesign(aspectRatio, input),
    };
  }, [entry, stats, cells, scope, locale, t, th]);
};

/**
 * A country or custom entry over the fan's contests (docs/history.md §13):
 * the strip, the numbers as sentences, every contest.
 */
const YoursCountry: React.FC<{ code: string }> = ({ code }) => {
  const t = useYoursText();
  const th = useTranslations('history');
  const { all, entries, entryOf, filter, options, filterLabel, setFilter } =
    useYours();
  const entry = useMemo(() => entryOf(code), [entryOf, code]);
  const stats = useMemo(() => entryStats(entries, code), [entries, code]);
  const cells = useStripCells(stats.participations);
  const isKnown = useMemo(
    () =>
      all.some(
        (c) =>
          c.participantCodes.includes(code) || c.hostingCountryCode === code,
      ),
    [all, code],
  );

  usePageFrame(useMemo(() => ({ title: entry.name }), [entry.name]));
  usePageImage(useEntryImage(entry, stats, cells));

  const here = stats.participations.length > 0 || stats.hosted.length > 0;
  const current = options.find((option) => option.value === filter);

  return (
    <article>
      <header className="flex flex-col gap-3 2cols:flex-row 2cols:items-center 2cols:gap-[18px]">
        <EntryFlagImage
          entry={entry}
          className="hidden h-[52px] w-[78px] flex-none rounded-lg object-cover 2cols:block"
        />
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2.5 text-[24px] font-extrabold leading-[1.1] tracking-[-0.03em] [overflow-wrap:anywhere] 2cols:text-[32px]">
            <EntryFlagImage
              entry={entry}
              className="h-[27px] w-[40px] flex-none rounded-[5px] object-cover 2cols:hidden"
            />
            {entry.name}
          </h2>
          {here && (
            <p className="mt-1.5 text-[12.5px] font-semibold leading-[1.45] text-white/70 2cols:text-[13.5px]">
              {t('country.summary', {
                contests: stats.participations.length,
                wins: stats.wins.length,
                hosted: stats.hosted.length,
              })}
              {code.startsWith('custom-') && ` ${t('country.own')}`}
            </p>
          )}
        </div>
        <YoursFilter className="w-full 2cols:w-auto" />
      </header>

      {!here ? (
        <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.06] px-4 py-3.5 text-[13.5px] font-semibold leading-[1.5] text-white/70">
          <p className="font-extrabold text-white">
            {t('country.nothingHere', {
              name: entry.name,
              filter: current ? filterLabel(current) : t('all'),
            })}
          </p>
          {isKnown && filter !== ALL_CONTESTS && (
            <button
              type="button"
              onClick={() => setFilter(ALL_CONTESTS)}
              className="mt-1 font-bold text-[var(--accent)] underline underline-offset-4"
            >
              {t('country.seeAll')}
            </button>
          )}
        </div>
      ) : (
        <>
          {stats.participations.length > 0 && (
            <>
              <ContestStrip code={code} cells={cells} />
              <section>
                <h3 className="mb-3 mt-7 text-[17px] font-extrabold tracking-[-0.02em] 2cols:text-[19px]">
                  {th('country.numbers.title')}
                </h3>
                <Numbers stats={stats} />
              </section>
            </>
          )}
          <ContestList code={code} stats={stats} />
        </>
      )}
    </article>
  );
};

/* ------------------------------ the numbers ------------------------------ */

const soft = 'font-semibold text-white/70';

const Numbers: React.FC<{ stats: YoursEntryStats }> = ({ stats }) => {
  const yoursPath = useYoursPath();
  const t = useYoursText();
  const th = useTranslations('history');
  const locale = useLocale();
  const { decimal, percent } = useNumberFormat();
  const { code, streaks } = stats;
  const link = (p: Participation, label: string) => (
    <HistoryLink
      to={yoursPath({ page: 'contest', id: p.contestId, entry: code })}
      title={contestTitle(p.contest)}
      className="underline decoration-white/20 underline-offset-[3px] transition-colors hover:decoration-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
    >
      {label}
    </HistoryLink>
  );
  const when = (list: Participation[]) =>
    list.length > 3 || list.some((p) => p.year === undefined)
      ? th('country.numbers.times', { count: list.length })
      : th('country.numbers.inYears', {
          years: joinWords(
            [...list].reverse().map((p) => String(p.year)),
            locale,
          ),
        });
  const channel = (value: { average: number; wins: number }) => (
    <>
      {t('country.onAverage', { place: decimal(value.average) })}{' '}
      <span className={soft}>{t('country.firsts', { count: value.wins })}</span>
    </>
  );
  const never = (count: number) => (count ? count : t('country.never'));
  const rows: [string, React.ReactNode][] = [
    [
      th('country.numbers.wins'),
      stats.wins.length ? (
        <>
          {stats.wins.length}:{' '}
          <span className={soft}>
            {[...stats.wins].reverse().map((p, i) => (
              <React.Fragment key={p.contestId}>
                {i > 0 && ', '}
                {link(p, String(p.year ?? contestTitle(p.contest)))}
              </React.Fragment>
            ))}
          </span>
        </>
      ) : (
        th('country.numbers.none')
      ),
    ],
    [
      t('country.finals'),
      <>
        {t('country.finalsOf', {
          finals: stats.finals,
          contests: stats.participations.length,
        })}
        {stats.preQualified > 0 && (
          <span className={soft}>
            {' '}
            {t('country.preQualified', { count: stats.preQualified })}
          </span>
        )}
      </>,
    ],
  ];

  if (stats.finals > 0) {
    rows.push([t('country.top10'), never(stats.top10)]);
    if (stats.best) {
      rows.push([
        th('country.numbers.best'),
        <>
          {th('country.place', { place: stats.best.place })}
          {/* A win's years are in the first line. */}
          {stats.best.place > 1 && (
            <span className={soft}> {when(stats.best.in)}</span>
          )}
        </>,
      ]);
    }
    if (stats.worst && stats.finals > 1) {
      rows.push([
        t('country.worst'),
        <>
          {th('country.place', { place: stats.worst.place })}
          <span className={soft}> {when(stats.worst.in)}</span>
        </>,
      ]);
    }
    if (stats.averagePlace !== null) {
      rows.push([t('country.average'), decimal(stats.averagePlace)]);
    }
    if (stats.jury) rows.push([t('country.jury'), channel(stats.jury)]);
    if (stats.televote)
      rows.push([t('country.televote'), channel(stats.televote)]);
  }
  if (stats.semiFinals > 0) {
    rows.push(
      [
        th('country.numbers.semiFinals'),
        <>
          {th('country.numbers.qualifiedFrom', {
            qualified: stats.qualified,
            entered: stats.semiFinals,
          })}
          <span className={soft}>
            {' '}
            ({percent(stats.qualified / stats.semiFinals)})
          </span>
        </>,
      ],
      [
        t('country.qualifiedRow'),
        t('country.nowAtMost', {
          now: streaks.currentQualifying,
          most: streaks.longestQualifying,
        }),
      ],
      [t('country.outRow'), never(streaks.longestNonQualifying)],
    );
  }
  if (stats.finals > 0) {
    rows.push(
      [t('country.top10Row'), never(streaks.longestTop10)],
      [
        t('country.winsRow'),
        streaks.longestWins > 1 ? streaks.longestWins : t('country.never'),
      ],
    );
  }
  rows.push([
    th('country.numbers.hosted'),
    stats.hosted.length ? (
      <>
        {th('country.numbers.hostedTimes', { count: stats.hosted.length })},{' '}
        <span className={soft}>
          {t('country.homeWins', { count: stats.homeWins })}
        </span>
      </>
    ) : (
      th('country.numbers.none')
    ),
  ]);
  if (stats.finals > 0) {
    rows.push(
      [t('country.lastPlaces'), never(stats.lastPlaces)],
      [t('country.nulPoints'), never(stats.nulPoints)],
    );
  }

  return (
    <dl className="border-b border-white/10 lg:columns-2 lg:gap-11">
      {rows.map(([label, value]) => (
        <div
          key={label}
          className="grid break-inside-avoid grid-cols-[132px_minmax(0,1fr)] gap-2.5 border-t border-white/10 py-2.5 text-[13px] leading-[1.45] 2cols:grid-cols-[180px_minmax(0,1fr)] 2cols:gap-3.5 2cols:text-[13.5px]"
        >
          <dt className="font-semibold text-white/70">{label}</dt>
          <dd className="font-bold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
};

/* ------------------------------ every contest ------------------------------ */

const ContestList: React.FC<{ code: string; stats: YoursEntryStats }> = ({
  code,
  stats,
}) => {
  const t = useYoursText();
  const [picked, setPicked] = useState<'all' | 'hosted'>('all');
  const tab =
    !stats.participations.length || (picked === 'hosted' && stats.hosted.length)
      ? 'hosted'
      : 'all';
  const rows: { contest: MyContestResult; participation?: Participation }[] =
    tab === 'hosted'
      ? stats.hosted
      : stats.participations.map((participation) => ({
          contest: participation.contest,
          participation,
        }));

  return (
    <section>
      <div className="mb-3 mt-8 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-[17px] font-extrabold tracking-[-0.02em] 2cols:text-[19px]">
          {t('country.list')}
        </h3>
        {stats.hosted.length > 0 && stats.participations.length > 0 && (
          <div
            role="tablist"
            aria-label={t('country.list')}
            className="dp-sim-seg inline-flex gap-0.5 rounded-xl p-[3px]"
          >
            {(['all', 'hosted'] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={value === tab}
                onClick={() => setPicked(value)}
                className={`${
                  value === tab ? 'is-on' : 'text-white/70 hover:text-white'
                } h-[32px] whitespace-nowrap rounded-[9px] px-3 text-[13px] font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent`}
              >
                {t(value === 'all' ? 'country.listAll' : 'country.listHosted')}
              </button>
            ))}
          </div>
        )}
      </div>
      <ul className="lg:columns-2 lg:gap-11">
        {rows.map(({ contest, participation }) => (
          <li
            key={contest.id}
            className="break-inside-avoid border-t border-white/10"
          >
            <ContestRow
              code={code}
              contest={contest}
              participation={participation}
            />
          </li>
        ))}
      </ul>
    </section>
  );
};

const ContestRow: React.FC<{
  code: string;
  contest: MyContestResult;
  participation?: Participation;
}> = ({ code, contest, participation }) => {
  const yoursPath = useYoursPath();
  const t = useYoursText();
  const th = useTranslations('history');
  const look = useBoardRowLook();
  const place = participation?.gfRank;
  const semi = participation?.semi;
  const tone =
    place === 1
      ? 'bg-countryItem-douzePointsBg text-countryItem-douzePointsText'
      : place !== undefined
      ? 'bg-countryItem-juryPointsBg text-countryItem-juryPointsText'
      : 'bg-countryItem-unqualifiedPointsBg text-countryItem-unqualifiedPointsText';
  const line = !participation
    ? t('country.satOut')
    : semi
    ? t('country.semi', {
        place: th('country.place', { place: semi.rank }),
        count: semi.size,
        stage: semi.stageName,
      })
    : participation.preQualified
    ? t('straightShort')
    : place !== undefined
    ? t('country.finalOnly')
    : '';

  return (
    <HistoryLink
      to={yoursPath({
        page: 'contest',
        id: contest.id,
        ...(participation ? { entry: code } : {}),
      })}
      className="grid grid-cols-[42px_minmax(0,1fr)_54px] items-center gap-2.5 rounded py-2 transition-colors hover:bg-white/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent 2cols:grid-cols-[52px_minmax(0,1fr)_auto_56px] 2cols:gap-3.5 2cols:px-1.5"
    >
      <span className="text-[14px] font-extrabold tabular-nums 2cols:text-[15px]">
        {contest.year ?? '–'}
      </span>
      <span className="min-w-0 text-[13px] font-bold leading-[1.3] 2cols:text-[13.5px]">
        <span className="block truncate">{contest.name}</span>
        <span className="block truncate text-[12px] font-semibold text-white/70 2cols:text-[12.5px]">
          {line}
        </span>
      </span>
      <span className="hidden whitespace-nowrap text-right text-[12.5px] font-semibold tabular-nums text-white/55 2cols:block">
        {place !== undefined
          ? th('entry.points', { points: participation?.gfPoints ?? 0 })
          : participation
          ? th('country.strip.resultNq')
          : ''}
      </span>
      <span
        className={`dp-scoreboard-font grid h-7 place-items-center ${
          look.rounded ? 'rounded-full' : 'rounded-[3px]'
        } text-[12px] font-extrabold tabular-nums ${tone}`}
      >
        {place !== undefined
          ? th('country.place', { place })
          : participation
          ? th('search.nq')
          : '–'}
      </span>
    </HistoryLink>
  );
};

export default YoursCountry;
