'use client';
import { ChevronRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import React, { useMemo, useRef, useState } from 'react';

import { EditionSeries, EditionsIndex, entrySegmentOf } from '../editionsData';
import { joinWords } from '../languages';
import { countryNameIn, countryNameNow } from '../names';
import { historyPath } from '../route';
import { CountryStats, countryStats, StripCell } from '../stats/country';
import { factsOfCountry } from '../stats/facts';
import {
  Relationship,
  relationships,
  VoteChannel,
} from '../stats/relationships';
import type { VotesView } from '../stats/votesView';
import { CELL_LOOK, LEGEND } from '../stripLook';
import { useEditionsVotes, useHistoryFacts } from '../useHistoryData';

import HistoryFacts from './HistoryFacts';
import HistoryLink from './HistoryLink';
import { HistoryRow, PlaceBadge } from './HistoryRow';
import { usePageImage } from './historyShare';
import { useElementWidth } from './useElementWidth';

import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';
import { buildCountryDesign } from '@/graphics/templates/history';
import { getFlagPath } from '@/helpers/getFlagPath';
import { languageTag } from '@/i18n/catalog';
import type { ShareImageAspectRatio } from '@/state/generalStore';

/**
 * A country (.scratch/history/spec-v2.md §4, mock state 2): the year strip,
 * the numbers as sentences, who it gives most to and gets most from, every
 * entry. Eurovision and Junior are two URLs; Junior has no votes section
 * (no ballots).
 */

const FIRST_SHOWN = 5;
const CHANNELS: VoteChannel[] = ['combined', 'jury', 'televote'];

const segButton = (on: boolean) =>
  `${
    on ? 'is-on' : 'text-white/70 hover:text-white'
  } h-[32px] whitespace-nowrap rounded-[9px] px-3 text-[13px] font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent inline-flex items-center`;

const useFormatters = () => {
  const locale = useLocale();

  return useMemo(
    () => ({
      decimal: new Intl.NumberFormat(languageTag(locale), {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
      list: { format: (items: string[]) => joinWords(items, locale) },
    }),
    [locale],
  );
};

/** The country's share image: its strip and three numbers. */
const useCountryImage = (stats: CountryStats) => {
  const t = useTranslations('history');
  const { list } = useFormatters();

  return useMemo(() => {
    const { series, code, strip, wins, best } = stats;
    const name = countryNameNow(code);
    const lastWin = wins[wins.length - 1];
    // A winner's best place is always 1st: its last win says more.
    const third = lastWin
      ? t('share.lastWin', { count: wins.length, year: String(lastWin) })
      : best
      ? t('share.bestPlace', {
          place: t('country.place', { place: best.place }),
          when:
            best.years.length > 3
              ? t('country.numbers.times', { count: best.years.length })
              : list.format(best.years.map(String)),
        })
      : '';
    const first = Math.floor(strip[0].year / 10) * 10;
    const last = strip[strip.length - 1].year;
    const input = {
      code,
      name,
      contest: t(series === 'esc' ? 'share.atEsc' : 'share.atJesc'),
      numbers: [
        t('share.appearances', { count: stats.appearances }),
        t('share.wins', { count: wins.length }),
        third,
      ].filter(Boolean),
      cells: strip.map(({ year, kind, place }) => ({ year, kind, place })),
      decadeLabels: Array.from(
        { length: Math.floor((last - first) / 10) + 1 },
        (_, i) => t('country.strip.decade', { decade: first + i * 10 }),
      ),
      dqLabel: t('edition.dq'),
      legend: LEGEND.filter(
        (kind) =>
          kind !== 'absent' &&
          kind !== 'cancelled' &&
          strip.some((cell) => cell.kind === kind),
      ).map((kind) => ({ kind, label: t(`country.strip.${kind}`) })),
    };

    return {
      name: series === 'esc' ? name : `${name} (${t('seriesTab.jesc')})`,
      design: (aspectRatio: ShareImageAspectRatio) =>
        buildCountryDesign(aspectRatio, input),
    };
  }, [stats, t, list]);
};

const HistoryCountryPage: React.FC<{
  code: string;
  series: EditionSeries;
  index: EditionsIndex;
}> = ({ code, series, index }) => {
  const t = useTranslations('history');
  const votesState = useEditionsVotes(series === 'esc');
  const votes = votesState.status === 'ready' ? votesState.votes : null;
  const stats = useMemo(
    () => countryStats(index, code, series, votes),
    [index, code, series, votes],
  );
  const facts = useHistoryFacts();
  const { list } = useFormatters();

  usePageImage(useCountryImage(stats));

  const hasEsc = index.entries.some(
    (e) => e.series === 'esc' && e.code === code,
  );
  const hasJunior = index.entries.some(
    (e) => e.series === 'jesc' && e.code === code,
  );
  const name = countryNameNow(code);
  const summary = t(
    series === 'esc' ? 'country.summaryEsc' : 'country.summaryJesc',
    {
      debut: stats.debut ?? 0,
      entries: stats.appearances,
      wins: stats.wins.length,
      hosted: stats.hosted.length,
    },
  );
  const otherNames = stats.otherNames.length
    ? t('country.otherNames', {
        names: list.format(
          stats.otherNames.map((n) =>
            n.from === n.until
              ? `${n.name} (${n.from})`
              : `${n.name} (${n.from}–${n.until})`,
          ),
        ),
      })
    : '';

  return (
    <article>
      <header className="flex flex-col gap-3 2cols:flex-row 2cols:items-center 2cols:gap-[18px]">
        <img
          src={getFlagPath(code)}
          alt=""
          className="hidden h-[52px] w-[78px] flex-none rounded-lg object-cover 2cols:block"
        />
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2.5 text-[24px] font-extrabold leading-[1.1] tracking-[-0.03em] 2cols:text-[32px]">
            <img
              src={getFlagPath(code)}
              alt=""
              className="h-[27px] w-[40px] flex-none rounded-[5px] object-cover 2cols:hidden"
            />
            {name}
          </h2>
          <p className="mt-1.5 text-[12.5px] font-semibold leading-[1.45] text-white/70 2cols:text-[13.5px]">
            {summary}
            {otherNames && ` ${otherNames}`}
          </p>
        </div>
        {hasEsc && hasJunior && (
          <nav
            aria-label={t('front.seriesSwitch')}
            className="dp-sim-seg inline-flex flex-none gap-0.5 self-start rounded-xl p-[3px] 2cols:self-center"
          >
            {(['esc', 'jesc'] as const).map((s) => (
              <HistoryLink
                key={s}
                to={historyPath({
                  kind: 'country',
                  code,
                  ...(s === 'jesc' ? { series: s } : {}),
                })}
                aria-current={s === series ? 'page' : undefined}
                className={segButton(s === series)}
              >
                {t(`seriesTab.${s}`)}
              </HistoryLink>
            ))}
          </nav>
        )}
      </header>

      <YearStrip stats={stats} />

      {facts.status === 'ready' && (
        <HistoryFacts
          facts={factsOfCountry(facts.facts, series, code)}
          series={series}
          nameOf={countryNameNow}
          limit={3}
          own={code}
          yearPath={(year) => {
            const entry = stats.strip.find((c) => c.year === year)?.entry;

            return (
              entry &&
              historyPath({
                kind: 'edition',
                series,
                year,
                entry: entrySegmentOf(entry.id),
              })
            );
          }}
          className="mt-6"
        />
      )}

      {/* Below the facts: hidden until they're in, so nothing jumps. */}
      <div className={facts.status === 'loading' ? 'invisible' : ''}>
        <div
          className={`mt-2 grid gap-x-11 ${
            series === 'esc'
              ? 'lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)]'
              : 'lg:grid-cols-[minmax(0,440px)]'
          }`}
        >
          <section>
            <h3 className="mb-3 mt-7 text-[17px] font-extrabold tracking-[-0.02em] 2cols:text-[19px]">
              {t('country.numbers.title')}
            </h3>
            <Numbers stats={stats} />
          </section>
          {series === 'esc' && (
            <VotesSection
              code={code}
              votes={votes}
              failed={votesState.status === 'failed'}
            />
          )}
        </div>

        <section>
          <div className="mb-3 mt-8 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 className="text-[17px] font-extrabold tracking-[-0.02em] 2cols:text-[19px]">
              {t('country.entries.title')}
            </h3>
            <p className="text-[12.5px] font-semibold text-white/55">
              {t('country.entries.count', { count: stats.entries.length })}
            </p>
          </div>
          <EntryList stats={stats} />
        </section>
      </div>
    </article>
  );
};

/* ------------------------------ the strip ------------------------------ */

/** Wide enough for a place in each cell on one line; else a row per decade. */
const MIN_CELL = 13;

const YearStrip: React.FC<{ stats: CountryStats }> = ({ stats }) => {
  const t = useTranslations('history');
  const look = useBoardRowLook();
  const ref = useRef<HTMLDivElement>(null);
  const width = useElementWidth(ref);
  const [shown, setShown] = useState<StripCell | null>(null);
  const { strip, series } = stats;
  const oneLine =
    width > 0 && (width - strip.length * 3) / strip.length >= MIN_CELL;
  const radius = look.rounded ? 'rounded-[5px]' : 'rounded-[2px]';

  const readout = (cell: StripCell) => {
    const { entry } = cell;

    if (!entry) return t('country.strip.readoutAbsent', { year: cell.year });

    const result =
      cell.kind === 'cancelled'
        ? t('country.strip.resultCancelled')
        : cell.kind === 'dq'
        ? t('country.strip.resultDq')
        : cell.kind === 'nq'
        ? t('country.strip.resultNq')
        : entry.place === undefined
        ? t('country.strip.resultUnknown')
        : entry.points === undefined
        ? t('country.strip.resultPlace', {
            place: t('country.place', { place: entry.place }),
          })
        : t('country.strip.resultPoints', {
            place: t('country.place', { place: entry.place }),
            points: entry.points,
          });

    return t('country.strip.readout', {
      year: cell.year,
      artist: entry.artist,
      song: entry.song,
      result,
    });
  };

  const cellOf = (cell: StripCell, size: 'line' | 'decade') => {
    const tall = cell.kind === 'won';
    const height =
      size === 'line'
        ? tall
          ? 'h-14'
          : 'h-[42px]'
        : tall
        ? 'h-[34px]'
        : 'h-7';
    const className = `${height} ${radius} ${
      CELL_LOOK[cell.kind]
    } dp-scoreboard-font relative grid min-w-0 place-items-center text-[10.5px] font-extrabold tabular-nums tracking-[-0.02em] ${
      size === 'line' ? 'max-w-[40px] flex-1' : ''
    }`;
    const label =
      cell.kind === 'nq'
        ? null
        : cell.kind === 'dq'
        ? t('edition.dq')
        : cell.place;
    const content =
      cell.kind === 'nq' ? (
        <span className="h-[2px] w-2 rounded-[1px] bg-current opacity-70" />
      ) : (
        label
      );

    if (!cell.entry) {
      return (
        <span
          key={cell.year}
          className={className}
          title={readout(cell)}
          aria-hidden
        />
      );
    }

    return (
      <HistoryLink
        key={cell.year}
        to={historyPath({
          kind: 'edition',
          series,
          year: cell.year,
          entry: entrySegmentOf(cell.entry.id),
        })}
        aria-label={readout(cell)}
        onMouseEnter={() => setShown(cell)}
        onMouseLeave={() => setShown(null)}
        onFocus={() => setShown(cell)}
        onBlur={() => setShown(null)}
        className={`${className} transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent`}
      >
        {content}
      </HistoryLink>
    );
  };

  const decades: number[] = [];

  for (
    let d = Math.floor(strip[0].year / 10) * 10;
    d <= strip[strip.length - 1].year;
    d += 10
  ) {
    decades.push(d);
  }

  return (
    <section className="mt-6" aria-label={t('country.strip.label')}>
      <div ref={ref}>
        {width === 0 ? (
          <div className="h-[72px]" />
        ) : oneLine ? (
          <>
            <div className="flex h-14 items-center gap-[3px]">
              {strip.map((cell) => cellOf(cell, 'line'))}
            </div>
            <div className="mt-1.5 flex gap-[3px]" aria-hidden>
              {strip.map((cell, i) => (
                <span
                  key={cell.year}
                  className="min-w-0 max-w-[40px] flex-1 overflow-visible whitespace-nowrap text-[11px] font-bold text-white/55"
                >
                  {i === 0 || cell.year % 10 === 0 ? cell.year : ''}
                </span>
              ))}
            </div>
          </>
        ) : (
          <div className="flex flex-col">
            {decades.map((decade) => (
              <div
                key={decade}
                className="grid h-9 grid-cols-[48px_repeat(10,minmax(0,1fr))] items-center gap-[3px]"
              >
                <span
                  className="text-[11.5px] font-bold text-white/55"
                  aria-hidden
                >
                  {t('country.strip.decade', { decade })}
                </span>
                {Array.from({ length: 10 }, (_, i) => {
                  const cell = strip.find((c) => c.year === decade + i);

                  return cell ? (
                    cellOf(cell, 'decade')
                  ) : (
                    <span key={decade + i} aria-hidden />
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>
      <p
        className="mt-2 min-h-[19px] truncate text-[12.5px] font-semibold text-white/80"
        aria-hidden
      >
        {shown ? readout(shown) : ''}
      </p>
      <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] font-semibold text-white/70">
        {LEGEND.filter((kind) => strip.some((cell) => cell.kind === kind)).map(
          (kind) => (
            <li key={kind} className="inline-flex items-center gap-[7px]">
              <span
                className={`grid h-3.5 w-3.5 flex-none place-items-center ${
                  look.rounded ? 'rounded-[4px]' : 'rounded-[2px]'
                } ${CELL_LOOK[kind]}`}
              >
                {kind === 'nq' && (
                  <span className="h-[1.5px] w-1.5 rounded-[1px] bg-current opacity-70" />
                )}
              </span>
              {t(`country.strip.${kind}`)}
            </li>
          ),
        )}
      </ul>
    </section>
  );
};

/* ------------------------------ the numbers ------------------------------ */

const Numbers: React.FC<{ stats: CountryStats }> = ({ stats }) => {
  const t = useTranslations('history');
  const { decimal, list } = useFormatters();
  const { series, code } = stats;
  const yearOf = (year: number) => {
    const entry = stats.entries.find((e) => e.year === year);

    return entry ? (
      <HistoryLink
        key={year}
        to={historyPath({
          kind: 'edition',
          series,
          year,
          entry: entrySegmentOf(entry.id),
        })}
        className="underline decoration-white/20 underline-offset-[3px] transition-colors hover:decoration-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      >
        {year}
      </HistoryLink>
    ) : (
      <React.Fragment key={year}>{year}</React.Fragment>
    );
  };
  const years = (list: number[]) =>
    list.map((year, i) => (
      <React.Fragment key={year}>
        {i > 0 && ', '}
        {yearOf(year)}
      </React.Fragment>
    ));
  const placeWhen = (place: { place: number; years: number[] }) => (
    <>
      {t('country.place', { place: place.place })}{' '}
      <span className="font-semibold text-white/70">
        {place.years.length > 2
          ? t('country.numbers.times', { count: place.years.length })
          : t('country.numbers.inYears', {
              years: list.format(place.years.map(String)),
            })}
      </span>
    </>
  );

  const byCity = new Map<string, number[]>();

  for (const h of stats.hosted) {
    byCity.set(h.city, [...(byCity.get(h.city) ?? []), h.year]);
  }

  const forOthers = stats.hosted.filter((h) => h.onBehalfOf);
  const rows: [string, React.ReactNode][] = [
    [
      t('country.numbers.wins'),
      stats.wins.length ? (
        <>
          {stats.wins.length}: {years(stats.wins)}
        </>
      ) : (
        t('country.numbers.none')
      ),
    ],
    [
      t('country.numbers.hosted'),
      <>
        {stats.hosted.length
          ? `${t('country.numbers.hostedTimes', {
              count: stats.hosted.length,
            })}: ${[...byCity]
              .sort((a, b) => b[1].length - a[1].length || a[1][0] - b[1][0])
              .map(([city, years]) => `${city} ${years.join(', ')}`)
              .join('; ')}`
          : t('country.numbers.none')}
        {forOthers.map((h) => (
          <span key={h.year} className="block font-semibold text-white/70">
            {t('country.numbers.onBehalfOf', {
              year: h.year,
              country: countryNameIn(h.onBehalfOf as string, h.year),
            })}
          </span>
        ))}
        {stats.heldForIt.map((h) => (
          <span key={h.year} className="block font-semibold text-white/70">
            {t('country.numbers.heldForIt', { year: h.year, city: h.city })}
          </span>
        ))}
      </>,
    ],
  ];

  if (stats.best) rows.push([t('country.numbers.best'), placeWhen(stats.best)]);
  if (stats.worst)
    rows.push([t('country.numbers.worst'), placeWhen(stats.worst)]);
  if (stats.average) {
    rows.push([
      t('country.numbers.average'),
      <>
        {decimal.format(stats.average.place)}{' '}
        <span className="font-semibold text-white/70">
          {t('country.numbers.finals', { count: stats.average.finals })}
        </span>
      </>,
    ]);
  }
  if (stats.semiFinals && stats.semiFinals.entered > 0) {
    rows.push([
      t('country.numbers.semiFinals'),
      <>
        {t('country.numbers.qualifiedFrom', {
          qualified: stats.semiFinals.qualified,
          entered: stats.semiFinals.entered,
        })}{' '}
        <span className="font-semibold text-white/70">
          {t('country.numbers.since2004')}
        </span>
      </>,
    ]);
  }

  return (
    <dl className="flex flex-col" data-country={code}>
      {rows.map(([label, value]) => (
        <div
          key={label}
          className="grid grid-cols-[118px_minmax(0,1fr)] gap-2.5 border-t border-white/10 py-2.5 text-[13px] leading-[1.45] last:border-b 2cols:grid-cols-[150px_minmax(0,1fr)] 2cols:gap-3.5 2cols:text-[13.5px]"
        >
          <dt className="font-semibold text-white/70">{label}</dt>
          <dd className="font-bold">{value}</dd>
        </div>
      ))}
    </dl>
  );
};

/* ------------------------------ votes ------------------------------ */

const VotesSection: React.FC<{
  code: string;
  votes: VotesView | null;
  failed: boolean;
}> = ({ code, votes, failed }) => {
  const t = useTranslations('history');
  const [channel, setChannel] = useState<VoteChannel>('combined');
  const lists = useMemo(
    () =>
      votes
        ? {
            gives: relationships(votes, code, 'gives', channel),
            gets: relationships(votes, code, 'gets', channel),
          }
        : null,
    [votes, code, channel],
  );

  return (
    <section>
      <div className="mb-1 mt-7 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-[17px] font-extrabold tracking-[-0.02em] 2cols:text-[19px]">
          {t('country.votes.title')}
        </h3>
        <div
          role="tablist"
          aria-label={t('country.votes.channels')}
          className="dp-sim-seg inline-flex gap-0.5 rounded-xl p-[3px]"
        >
          {CHANNELS.map((c) => (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={c === channel}
              onClick={() => setChannel(c)}
              className={segButton(c === channel)}
            >
              {t(`country.votes.${c}`)}
            </button>
          ))}
        </div>
      </div>
      {failed ? (
        <p className="py-4 text-[13px] font-semibold text-white/70">
          {t('loadFailed')}
        </p>
      ) : !lists ? (
        <p className="py-4 text-[13px] font-semibold text-white/55">
          {t('country.votes.loading')}
        </p>
      ) : (
        <>
          <div className="grid gap-x-7 sm:grid-cols-2">
            <VoteList
              title={t('country.votes.gives')}
              code={code}
              list={lists.gives}
            />
            <VoteList
              title={t('country.votes.gets')}
              code={code}
              list={lists.gets}
            />
          </div>
          <p className="mt-2.5 text-[12px] font-semibold leading-[1.5] text-white/55">
            {t(
              channel === 'combined'
                ? 'country.votes.noteCombined'
                : 'country.votes.noteChannel',
            )}
          </p>
        </>
      )}
    </section>
  );
};

const VoteList: React.FC<{
  title: string;
  code: string;
  list: Relationship[];
}> = ({ title, code, list }) => {
  const t = useTranslations('history');
  const look = useBoardRowLook();
  const { decimal } = useFormatters();
  const [all, setAll] = useState(false);
  const shown = all ? list : list.slice(0, FIRST_SHOWN);

  return (
    <div className="min-w-0">
      <h4 className="mb-2 mt-4 text-[14px] font-extrabold">{title}</h4>
      {!list.length ? (
        <p className="text-[12.5px] font-semibold text-white/55">
          {t('country.votes.none')}
        </p>
      ) : (
        <ol className="flex flex-col gap-1">
          {shown.map((r, i) => {
            const row = (
              <>
                <span className="flex items-center gap-2.5">
                  <PlaceBadge look={look}>{i + 1}</PlaceBadge>
                  <HistoryRow
                    code={r.code}
                    name={countryNameNow(r.code)}
                    cap={decimal.format(r.average)}
                    look={look}
                    className="min-w-0 flex-1 transition-[box-shadow,transform] group-hover:-translate-y-px group-hover:shadow-[0_2px_8px_rgb(0_0_0/25%)]"
                  />
                </span>
                <span className="mt-1 block pl-[38px] text-[12px] font-semibold text-white/70">
                  {t('country.votes.line', {
                    points: r.points,
                    meetings: r.meetings,
                    twelves: r.twelves,
                  })}
                </span>
              </>
            );

            return (
              <li key={r.code}>
                {r.code === 'WW' ? (
                  <div className="py-0.5">{row}</div>
                ) : (
                  <HistoryLink
                    // The page's own country on the left.
                    to={historyPath({ kind: 'pair', a: code, b: r.code })}
                    className="group block rounded-xl py-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    {row}
                  </HistoryLink>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {list.length > FIRST_SHOWN && (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          className="mt-2 inline-flex items-center gap-1.5 pl-[38px] text-[13px] font-bold text-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        >
          {all
            ? t('country.votes.showFewer')
            : t('country.votes.showAll', { count: list.length })}
          <ChevronRight
            className={`h-[15px] w-[15px] transition-transform ${
              all ? '-rotate-90' : ''
            }`}
            aria-hidden
          />
        </button>
      )}
    </div>
  );
};

/* ------------------------------ every entry ------------------------------ */

const EntryList: React.FC<{ stats: CountryStats }> = ({ stats }) => {
  const t = useTranslations('history');
  const look = useBoardRowLook();
  const { series } = stats;

  return (
    <ul className="lg:columns-2 lg:gap-11">
      {stats.entries.map((entry) => {
        const cancelled = series === 'esc' && entry.year === 2020;
        const tone =
          entry.place === 1
            ? 'bg-countryItem-douzePointsBg text-countryItem-douzePointsText'
            : entry.place !== undefined && !cancelled
            ? 'bg-countryItem-juryPointsBg text-countryItem-juryPointsText'
            : 'bg-countryItem-unqualifiedPointsBg text-countryItem-unqualifiedPointsText';
        const box = cancelled
          ? '–'
          : entry.disqualified
          ? t('edition.dq')
          : entry.place !== undefined
          ? t('country.place', { place: entry.place })
          : entry.nq
          ? t('search.nq')
          : '–';
        const detail = cancelled
          ? t('country.entries.cancelled')
          : entry.disqualified
          ? t('country.strip.resultDq')
          : entry.nq
          ? t('country.strip.resultNq')
          : entry.points !== undefined
          ? t('entry.points', { points: entry.points })
          : '';

        return (
          <li
            key={entry.id}
            className="break-inside-avoid border-t border-white/10"
          >
            <HistoryLink
              to={historyPath({
                kind: 'edition',
                series,
                year: entry.year,
                entry: entrySegmentOf(entry.id),
              })}
              className="grid grid-cols-[42px_minmax(0,1fr)_54px] items-center gap-2.5 rounded py-2 transition-colors hover:bg-white/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent 2cols:grid-cols-[52px_minmax(0,1fr)_auto_56px] 2cols:gap-3.5 2cols:px-1.5"
            >
              <span className="text-[14px] font-extrabold tabular-nums 2cols:text-[15px]">
                {entry.year}
              </span>
              <span className="min-w-0 text-[13px] font-bold leading-[1.3] 2cols:text-[13.5px]">
                {entry.artist}
                <span className="block truncate text-[12px] font-semibold text-white/70 2cols:text-[12.5px]">
                  {entry.song}
                </span>
              </span>
              <span className="hidden whitespace-nowrap text-right text-[12.5px] font-semibold tabular-nums text-white/55 2cols:block">
                {detail}
              </span>
              <span
                className={`dp-scoreboard-font grid h-7 place-items-center ${
                  look.rounded ? 'rounded-full' : 'rounded-[3px]'
                } text-[12px] font-extrabold tabular-nums ${tone}`}
              >
                {box}
              </span>
            </HistoryLink>
          </li>
        );
      })}
    </ul>
  );
};

export default HistoryCountryPage;
