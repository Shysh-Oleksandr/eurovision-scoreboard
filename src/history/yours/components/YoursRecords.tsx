'use client';
import { useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import type { HistoryRowTone } from '../../components/HistoryRow';
import RecordBlock, { RecordRow } from '../../components/RecordBlock';
import { contestTitle } from '../contests';
import {
  RECORDS_FROM,
  YoursCountryRecord,
  yoursRecords,
  YoursScoreRecord,
} from '../records';
import { useYours, useYoursPath, useYoursText } from '../yoursContext';

import { useShareScope } from './YoursCountry';
import YoursFilter from './YoursFilter';
import { useYoursSummary } from './YoursFront';

import { useNumberFormat } from '@/hooks/useNumberFormat';
import type { MyContestResult } from '@/types/myResults';

const heading =
  'mt-7 text-[17px] font-extrabold tracking-[-0.02em] 2cols:text-[19px]';

/**
 * Records of the fan's contests (docs/history.md §13): History's lists.
 * Scores are ranked by their share of the final's points, since contests
 * differ in how many vote.
 */
const YoursRecords: React.FC = () => {
  const yoursPath = useYoursPath();
  const t = useYoursText();
  const th = useTranslations('history');
  const { entries, entryOf } = useYours();
  const summary = useYoursSummary();
  const scope = useShareScope();
  const format = useNumberFormat();
  const count = entries.contests.length;
  const records = useMemo(
    () => (count >= RECORDS_FROM ? yoursRecords(entries) : null),
    [entries, count],
  );

  /** A contest in a short line: its year, or its name without one. */
  const short = (contest: MyContestResult | undefined) =>
    contest ? String(contest.year ?? contest.name) : '';
  const entry = (code: string) => {
    const { name, flag } = entryOf(code);

    return { code, name, ...(flag ? { flag } : {}) };
  };
  const countries = <T extends YoursCountryRecord>(
    list: T[],
    line: (record: T) => string,
    tone: HistoryRowTone = 'jury',
  ): RecordRow[] =>
    list.map((record) => ({
      key: record.code,
      ...entry(record.code),
      value: record.value,
      tone,
      to: yoursPath({ page: 'country', code: record.code }),
      line: line(record),
    }));
  const years = ({ contests }: YoursCountryRecord) =>
    contests.length > 8
      ? t('years', {
          first: short(contests[0]),
          last: short(contests[contests.length - 1]),
        })
      : contests.map(short).join(', ');
  const span = ({ contests }: YoursCountryRecord) =>
    t('years', {
      first: short(contests[0]),
      last: short(contests[contests.length - 1]),
    });
  const place = (value: number) => th('country.place', { place: value });
  const scores = (
    list: YoursScoreRecord[],
    line: (record: YoursScoreRecord, contest: string) => string,
    tone: HistoryRowTone = 'jury',
  ): RecordRow[] =>
    list.map((record) => ({
      key: `${record.contest.id}-${record.code}`,
      ...entry(record.code),
      // Ranked by the share; the box shows the points.
      value: Math.round(record.share * 1e9),
      cap: format.whole(record.points),
      tone,
      to: yoursPath({
        page: 'contest',
        id: record.contest.id,
        entry: record.code,
      }),
      line: line(record, contestTitle(record.contest)),
    }));
  const share = (record: YoursScoreRecord, contest: string) =>
    t('records.share', { share: format.percent(record.share), contest });
  const margin = (record: YoursScoreRecord, contest: string) => {
    const country = entryOf(record.over ?? '').name;

    return record.points === 0
      ? t('records.level', { country, contest })
      : t('records.ahead', {
          share: format.margin(record.share),
          country,
          contest,
        });
  };
  const block = (
    title: string,
    rows: RecordRow[],
    options: Partial<React.ComponentProps<typeof RecordBlock>> = {},
  ) =>
    rows.length > 0 && (
      <RecordBlock
        key={title}
        title={title}
        rows={rows}
        span={scope}
        short
        shareMax={20}
        {...options}
      />
    );

  return (
    <article>
      <header className="flex flex-col gap-3 2cols:flex-row 2cols:items-start 2cols:gap-[18px]">
        <div className="min-w-0 flex-1">
          <h2 className="text-[24px] font-extrabold leading-[1.1] tracking-[-0.03em] 2cols:text-[32px]">
            {t('records.title')}
          </h2>
          <p className="mt-1.5 text-[12.5px] font-semibold leading-[1.5] text-white/70 2cols:text-[13.5px]">
            {summary}
          </p>
        </div>
        <YoursFilter className="w-full 2cols:w-auto" />
      </header>

      {!records ? (
        <div className="mt-5 max-w-[560px] rounded-xl border border-white/10 bg-white/[0.06] px-4 py-3.5 text-[13.5px] font-semibold leading-[1.5] text-white/70">
          <b className="block font-extrabold text-white">
            {t('records.toGo', { count: RECORDS_FROM - count })}
          </b>
          {t('records.from')}
        </div>
      ) : (
        <>
          <h3 className={heading}>{t('records.countries')}</h3>
          <div className="grid gap-x-7 gap-y-1 2cols:grid-cols-2 lg:grid-cols-4">
            {block(
              th('records.mostWins'),
              countries(records.mostWins, years, 'douze'),
            )}
            {block(
              t('records.mostContests'),
              countries(records.mostContests, ({ code }) =>
                t('records.finals', {
                  count: (entries.byCode.get(code) ?? []).filter(
                    (p) => p.status === 'FINAL',
                  ).length,
                }),
              ),
            )}
            {block(
              t('records.withoutWin'),
              countries(records.withoutWin, ({ best }) =>
                best === null
                  ? t('records.neverFinal')
                  : t('records.best', { place: place(best) }),
              ),
            )}
            {block(
              th('records.longestWait'),
              countries(records.longestWait, ({ contests }) =>
                t('records.between', {
                  from: short(contests[0]),
                  to: short(contests[1]),
                }),
              ),
            )}
            {block(
              t('records.winsRow'),
              countries(records.winsInARow, years, 'douze'),
            )}
            {block(
              t('records.qualifiedRow'),
              countries(records.qualifiedInARow, span),
            )}
            {block(
              t('records.homeWins'),
              countries(
                records.homeWins,
                ({ hosted }) => t('records.hosted', { count: hosted }),
                'douze',
              ),
            )}
          </div>

          <h3 className={`${heading} mt-8`}>{t('records.scores')}</h3>
          <p className="mt-1 max-w-[760px] text-[12.5px] font-semibold leading-[1.5] text-white/55">
            {t('records.scoresWhy')}
          </p>
          <div className="grid gap-x-9 gap-y-1 2cols:grid-cols-2 lg:grid-cols-3">
            {block(
              th('records.highestWinning'),
              scores(records.highestWinning, share, 'douze'),
            )}
            {block(
              th('records.lowestWinning'),
              scores(records.lowestWinning, share, 'douze'),
            )}
            {block(
              th('records.highestNotWinning'),
              scores(records.bestWithoutWinning, (record, contest) =>
                t('records.sharePlace', {
                  share: format.percent(record.share),
                  contest,
                  place: place(record.place),
                }),
              ),
            )}
            {block(
              th('records.biggestMargin'),
              scores(records.biggestMargin, margin),
            )}
            {block(
              th('records.smallestMargin'),
              scores(records.smallestMargin, margin),
            )}
            {block(
              t('records.nulPoints'),
              records.nulPoints.map(({ code, contest }) => ({
                key: `${contest.id}-${code}`,
                ...entry(code),
                value: 0,
                tone: 'out' as const,
                to: yoursPath({
                  page: 'contest',
                  id: contest.id,
                  entry: code,
                }),
                line: contestTitle(contest),
                year: contest.year,
              })),
              { ranked: false, count: true },
            )}
          </div>
        </>
      )}
    </article>
  );
};

export default YoursRecords;
