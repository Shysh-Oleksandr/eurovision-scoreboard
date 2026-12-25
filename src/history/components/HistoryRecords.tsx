'use client';
import { ChevronRight, Image as ImageIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo, useState } from 'react';

import {
  EditionIndexEntry,
  EditionSeries,
  EditionsIndex,
  entrySegmentOf,
} from '../editionsData';
import { countryNameIn, countryNameNow } from '../names';
import { historyPath } from '../route';
import {
  ChannelZero,
  CountryRecord,
  EntryRecord,
  MarginRecord,
  RECORD_ERAS,
  seriesRecords,
} from '../stats/records';
import { competitionRanks } from '../stats/votesView';
import { useEditionsVotes } from '../useHistoryData';

import HistoryLink from './HistoryLink';
import { HistoryRow, HistoryRowTone } from './HistoryRow';
import { useHistoryShare } from './historyShare';

import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';
import { buildRecordDesign } from '@/graphics/templates/history';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import type { ShareImageAspectRatio } from '@/state/generalStore';

/**
 * Records (.scratch/history/spec-v2.md §6, mock state 4): counts all-time,
 * the nul points club, points records per era (the points system changed).
 * Top 10 with ties, competition ranks; phones show 5 then the rest.
 */

/** The message key of each era's line and tab. */
const ERA_KEY: Record<string, string> = {
  '1957-1974': 'e1957',
  '1975-2015': 'e1975',
  '2016': 'e2016',
  '2003-2016': 'j2003',
  '2017': 'j2017',
};

const segButton = (on: boolean) =>
  `${
    on ? 'is-on' : 'text-white/70 hover:text-white'
  } inline-flex h-[32px] items-center whitespace-nowrap rounded-[9px] px-3 text-[13px] font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent`;

type Row = {
  key: string;
  code: string;
  name: string;
  value: number;
  tone: HistoryRowTone;
  to: string;
  line: string;
  /** The part of `line` to stress (the artist). */
  strong?: string;
  /** The share image's grid (nul points): the year under the flag. */
  year?: number;
};

/** `line` with its stressed part. */
const Line: React.FC<{ row: Row }> = ({ row }) => {
  const at = row.strong ? row.line.indexOf(row.strong) : -1;

  if (!row.strong || at < 0) return <>{row.line}</>;

  return (
    <>
      {row.line.slice(0, at)}
      <b className="font-bold text-white">{row.strong}</b>
      {row.line.slice(at + row.strong.length)}
    </>
  );
};

const RecordBlock: React.FC<{
  title: string;
  why?: string;
  rows: Row[];
  /** Rows shown before "All N" on phones. */
  first?: number;
  ranked?: boolean;
  columns?: boolean;
  count?: boolean;
  /** The share image's second line: the series and its years, or the era. */
  span: string;
  /** The share image as a grid of flags, under its own title. */
  grid?: { title: string; subtitle: string };
}> = ({
  title,
  why,
  rows,
  first = 5,
  ranked = true,
  columns,
  count,
  span,
  grid,
}) => {
  const t = useTranslations('history');
  const look = useBoardRowLook();
  const wide = useMediaQuery('(min-width: 576px)');
  const [all, setAll] = useState(false);
  const { openImage } = useHistoryShare();
  const ranks = competitionRanks(rows, (r) => r.value);
  const shown = wide || all ? rows : rows.slice(0, first);

  const share = () => {
    const input = {
      title: grid?.title ?? title,
      subtitle: grid?.subtitle ?? span,
      grid: !!grid,
      rows: rows.map((row, i) => ({
        code: row.code,
        name: row.name,
        value: String(row.value),
        tone: row.tone,
        line: grid ? String(row.year ?? '') : row.line,
        ...(ranked ? { rank: ranks[i] } : {}),
      })),
    };

    openImage({
      name: input.title,
      design: (aspectRatio: ShareImageAspectRatio) =>
        buildRecordDesign(aspectRatio, input),
    });
  };

  return (
    <div className="min-w-0">
      <div className="mb-1 mt-3 flex items-center gap-2">
        <h4 className="min-w-0 flex-1 text-[15px] font-extrabold tracking-[-0.01em]">
          {title}
          {count && (
            <span className="ml-1.5 text-[12.5px] font-semibold text-white/55">
              {rows.length}
            </span>
          )}
        </h4>
        {rows.length > 0 && (
          <button
            type="button"
            onClick={share}
            aria-label={t('share.record', { list: title })}
            title={t('share.record', { list: title })}
            className="grid size-8 flex-none place-items-center rounded-[10px] text-white/55 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          >
            <ImageIcon className="size-4" aria-hidden />
          </button>
        )}
      </div>
      {why && (
        <p className="mb-2 text-[12px] font-semibold leading-[1.45] text-white/55">
          {why}
        </p>
      )}
      <ol className={columns ? 'lg:columns-2 lg:gap-6' : ''}>
        {shown.map((row, i) => (
          <li key={row.key} className="break-inside-avoid">
            <HistoryLink
              to={row.to}
              className="group grid grid-cols-[26px_minmax(0,1fr)] items-center gap-x-2 rounded-xl py-[3px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            >
              <span className="text-right text-[13px] font-extrabold tabular-nums text-white/55">
                {ranked ? ranks[i] : ''}
              </span>
              <HistoryRow
                code={row.code}
                name={row.name}
                cap={row.value}
                tone={row.tone}
                look={look}
                className="transition-[box-shadow,transform] group-hover:-translate-y-px group-hover:shadow-[0_2px_8px_rgb(0_0_0/25%)]"
              />
              <span className="col-start-2 min-w-0 truncate pb-1 pl-3.5 pt-0.5 text-[12px] font-semibold text-white/70">
                <Line row={row} />
              </span>
            </HistoryLink>
          </li>
        ))}
      </ol>
      {!wide && rows.length > first && (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          className="ml-[34px] mt-1.5 inline-flex items-center gap-1.5 text-[13px] font-bold text-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        >
          {all
            ? t('country.votes.showFewer')
            : t('records.showAll', { count: rows.length })}
          <ChevronRight
            className={`size-[15px] ${all ? '-rotate-90' : ''}`}
            aria-hidden
          />
        </button>
      )}
    </div>
  );
};

const HistoryRecords: React.FC<{
  series: EditionSeries;
  index: EditionsIndex;
}> = ({ series, index }) => {
  const t = useTranslations('history');
  const votesState = useEditionsVotes(series === 'esc');
  const votes = votesState.status === 'ready' ? votesState.votes : null;
  const waiting = series === 'esc' && !votes;
  const records = useMemo(
    () => seriesRecords(index, series, votes),
    [index, series, votes],
  );
  const eras = RECORD_ERAS[series];
  const [eraIndex, setEraIndex] = useState(eras.length - 1);
  const era = records.eras[Math.min(eraIndex, eras.length - 1)];
  const first = Math.min(
    ...index.editions.filter((e) => e.series === series).map((e) => e.year),
  );
  const last = Math.max(
    ...index.editions.filter((e) => e.series === series).map((e) => e.year),
  );

  const entryTo = (entry: EditionIndexEntry) =>
    historyPath({
      kind: 'edition',
      series,
      year: entry.year,
      entry: entrySegmentOf(entry.id),
    });
  const song = (entry: EditionIndexEntry) =>
    `${entry.year}, ${entry.artist}, ${entry.song}`;
  const seriesName = t(`series.${series}`);
  const span = t('share.span', {
    series: seriesName,
    from: String(first),
    to: String(last),
  });
  const countryRows = (
    list: CountryRecord[],
    line: (r: CountryRecord) => string,
    tone: HistoryRowTone = 'jury',
  ): Row[] =>
    list.map((r) => ({
      key: r.code,
      code: r.code,
      name: countryNameNow(r.code),
      value: r.value,
      tone,
      to: historyPath({
        kind: 'country',
        code: r.code,
        ...(series === 'jesc' ? { series } : {}),
      }),
      line: line(r),
    }));
  const entryRows = <T extends EntryRecord>(
    list: T[],
    line: (r: T) => string,
    tone: HistoryRowTone = 'jury',
  ): Row[] =>
    list.map((r) => ({
      key: `${r.entry.id}-${r.stage}-${'channel' in r ? r.channel : ''}`,
      code: r.entry.code,
      name: countryNameIn(r.entry.code, r.entry.year),
      value: r.value,
      tone,
      to: entryTo(r.entry),
      line: line(r),
      strong: r.entry.artist,
      year: r.entry.year,
    }));
  const marginLine = (r: MarginRecord) =>
    r.shared
      ? t('records.shared', { year: r.entry.year })
      : r.runnerUp && r.value === 0
      ? t('records.tieBreak', {
          year: r.entry.year,
          country: countryNameIn(r.runnerUp.code, r.entry.year),
        })
      : r.runnerUp
      ? t('records.ahead', {
          year: r.entry.year,
          country: countryNameIn(r.runnerUp.code, r.entry.year),
        })
      : String(r.entry.year);
  const loading = (
    <p className="py-2 text-[12.5px] font-semibold text-white/55">
      {t('country.votes.loading')}
    </p>
  );
  const eraKey = ERA_KEY[era.era.id];
  const eraSpan =
    era.era.until >= 9999
      ? t('share.spanFrom', { series: seriesName, from: String(era.era.from) })
      : t('share.span', {
          series: seriesName,
          from: String(era.era.from),
          to: String(era.era.until),
        });

  return (
    <article>
      <header className="flex flex-col gap-3 2cols:flex-row 2cols:items-start 2cols:gap-[18px]">
        <div className="min-w-0 flex-1">
          <h2 className="text-[24px] font-extrabold leading-[1.1] tracking-[-0.03em] 2cols:text-[32px]">
            {t('records.heading', { series: t(`series.${series}`) })}
          </h2>
          <p className="mt-1.5 max-w-[640px] text-[12.5px] font-semibold leading-[1.5] text-white/70 2cols:text-[13.5px]">
            {t('records.lede', { first, last })}
          </p>
        </div>
        <nav
          aria-label={t('front.seriesSwitch')}
          className="dp-sim-seg inline-flex flex-none gap-0.5 self-start rounded-xl p-[3px]"
        >
          {(['esc', 'jesc'] as const).map((s) => (
            <HistoryLink
              key={s}
              to={historyPath({ kind: 'records', series: s })}
              aria-current={s === series ? 'page' : undefined}
              className={segButton(s === series)}
            >
              {t(`seriesTab.${s}`)}
            </HistoryLink>
          ))}
        </nav>
      </header>

      <h3 className="mt-7 text-[17px] font-extrabold tracking-[-0.02em] 2cols:text-[19px]">
        {t('records.allTime')}
      </h3>
      <div className="grid gap-x-7 gap-y-1 2cols:grid-cols-2 lg:grid-cols-4">
        <RecordBlock
          span={span}
          title={t('records.mostWins')}
          rows={countryRows(
            records.mostWins,
            (r) => r.years.join(', '),
            'douze',
          )}
        />
        <RecordBlock
          span={span}
          title={t('records.mostAppearances')}
          rows={countryRows(records.mostAppearances, (r) =>
            t('records.since', { year: r.since ?? 0 }),
          )}
        />
        <RecordBlock
          span={span}
          title={t('records.withoutWin')}
          rows={countryRows(records.mostAppearancesWithoutWin, (r) =>
            t('records.since', { year: r.since ?? 0 }),
          )}
        />
        {records.longestWait.length > 0 && (
          <RecordBlock
            span={span}
            title={t('records.longestWait')}
            rows={countryRows(records.longestWait, (r) =>
              t('records.waitLine', {
                from: r.years[0],
                to: r.years[1],
                count: r.value,
              }),
            )}
          />
        )}
      </div>

      <h3 className="mt-8 text-[17px] font-extrabold tracking-[-0.02em] 2cols:text-[19px]">
        {t('records.nulClub')}
      </h3>
      {series === 'esc' ? (
        <div className="grid gap-x-9 gap-y-1 lg:grid-cols-[2fr_1fr]">
          <RecordBlock
            span={span}
            title={t('records.nulFinals')}
            grid={{
              title: t('records.nulClub'),
              subtitle: t('share.nulFinals'),
            }}
            rows={entryRows(
              records.nulPoints.finals,
              (r) => song(r.entry),
              'out',
            )}
            first={8}
            ranked={false}
            columns
            count
          />
          <div className="min-w-0">
            {waiting ? (
              loading
            ) : (
              <>
                <RecordBlock
                  span={span}
                  title={t('records.nulSemis')}
                  why={t('records.nulSemisWhy')}
                  rows={entryRows(
                    records.nulPoints.semiFinals,
                    (r) => song(r.entry),
                    'out',
                  )}
                  ranked={false}
                  count
                />
                <RecordBlock
                  span={span}
                  title={t('records.nulChannels')}
                  why={t('records.nulChannelsWhy')}
                  rows={entryRows(
                    records.nulPoints.channels,
                    (r: ChannelZero) =>
                      t(
                        r.channel === 'jury'
                          ? 'records.zeroJury'
                          : 'records.zeroTelevote',
                        { year: r.entry.year, points: r.points },
                      ),
                    'out',
                  )}
                  first={4}
                  ranked={false}
                  count
                />
              </>
            )}
          </div>
        </div>
      ) : (
        <p className="mt-2 text-[13px] font-semibold text-white/70">
          {t('records.noJuniorNul')}
        </p>
      )}

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <h3 className="text-[17px] font-extrabold tracking-[-0.02em] 2cols:text-[19px]">
          {t('records.byEra')}
        </h3>
        <div
          role="tablist"
          aria-label={t('records.eras')}
          className="dp-sim-seg inline-flex max-w-full gap-0.5 overflow-x-auto rounded-xl p-[3px] [scrollbar-width:none]"
        >
          {eras.map((e, i) => (
            <button
              key={e.id}
              type="button"
              role="tab"
              aria-selected={i === eraIndex}
              onClick={() => setEraIndex(i)}
              className={segButton(i === eraIndex)}
            >
              {e.until >= 9999
                ? t('records.fromYear', { year: e.from })
                : `${e.from}–${e.until}`}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-2 text-[12.5px] font-semibold leading-[1.5] text-white/55">
        {t(`records.era.${eraKey}`)}
      </p>
      <div className="grid gap-x-9 gap-y-1 lg:grid-cols-3">
        <RecordBlock
          span={eraSpan}
          key={`hi-${era.era.id}`}
          title={t('records.highestWinning')}
          rows={entryRows(era.highestWinning, (r) => song(r.entry), 'douze')}
        />
        <RecordBlock
          span={eraSpan}
          key={`lo-${era.era.id}`}
          title={t('records.lowestWinning')}
          rows={entryRows(era.lowestWinning, (r) => song(r.entry), 'douze')}
        />
        <RecordBlock
          span={eraSpan}
          key={`big-${era.era.id}`}
          title={t('records.biggestMargin')}
          rows={entryRows(era.biggestMargin, marginLine)}
        />
        <RecordBlock
          span={eraSpan}
          key={`small-${era.era.id}`}
          title={t('records.smallestMargin')}
          rows={entryRows(era.smallestMargin, marginLine)}
        />
        <RecordBlock
          span={eraSpan}
          key={`nw-${era.era.id}`}
          title={t('records.highestNotWinning')}
          rows={entryRows(
            era.highestNotWinning,
            (r) =>
              `${song(r.entry)}, ${t('country.place', {
                place: r.entry.place ?? 0,
              })}`,
          )}
        />
        {era.mostTwelves &&
          (waiting ? (
            <div>
              <h4 className="mb-1 mt-4 text-[15px] font-extrabold">
                {t('records.mostTwelves')}
              </h4>
              {loading}
            </div>
          ) : (
            <RecordBlock
              span={eraSpan}
              key={`tw-${era.era.id}`}
              title={t('records.mostTwelves')}
              rows={entryRows(era.mostTwelves, (r) => song(r.entry), 'douze')}
            />
          ))}
      </div>
    </article>
  );
};

export default HistoryRecords;
