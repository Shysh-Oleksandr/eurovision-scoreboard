'use client';
import { useLocale, useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import { EditionsIndex, entryCodeOf } from '../editionsData';
import { countryNameIn } from '../names';
import { historyPath } from '../route';
import { showsOn } from '../stats/onThisDay';

import EditionLogo from './EditionLogo';
import HistoryLink from './HistoryLink';
import { useStageLabel } from './useStageLabel';

import { getFlagPath } from '@/helpers/getFlagPath';
import { languageTag } from '@/i18n/catalog';

/**
 * On this day (.scratch/history/spec-v2.md §8, mock state 1): the shows held
 * on today's date (the device's), both series, newest first. Nothing on the
 * other days (65 days of the year have a show).
 */
const OnThisDay: React.FC<{ index: EditionsIndex; today?: Date }> = ({
  index,
  today,
}) => {
  const t = useTranslations('history');
  const locale = languageTag(useLocale());
  const stageLabel = useStageLabel();
  const date = useMemo(() => today ?? new Date(), [today]);
  const shows = useMemo(
    () => showsOn(index, date.getMonth() + 1, date.getDate()),
    [index, date],
  );

  if (!shows.length) return null;

  const day = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
  }).format(date);
  const stagesOf = (series: string, year: number) =>
    index.editions.find((e) => e.series === series && e.year === year)
      ?.stages ?? [];

  return (
    <section
      aria-labelledby="history-on-this-day"
      className="mt-4 rounded-[14px] border border-white/10 bg-[var(--p-900)] py-3 2cols:mt-[18px] 2cols:px-[18px] 2cols:pb-[18px] 2cols:pt-4"
    >
      <h3
        id="history-on-this-day"
        className="flex items-baseline gap-2 px-3.5 text-[16px] font-extrabold tracking-[-0.015em] 2cols:px-0"
      >
        {t('onThisDay.title')}
        <span className="text-[12.5px] font-semibold tracking-normal text-white/55">
          {t('onThisDay.count', { date: day, count: shows.length })}
        </span>
      </h3>
      <ul className="mt-3 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-3.5 [scrollbar-width:none] 2cols:grid 2cols:snap-none 2cols:grid-cols-[repeat(auto-fill,minmax(232px,1fr))] 2cols:overflow-visible 2cols:px-0 [&::-webkit-scrollbar]:hidden">
        {shows.map((show) => {
          const codes = show.first.map(entryCodeOf);
          const stage = stageLabel(
            show.stage,
            stagesOf(show.series, show.year),
          );
          const line =
            codes.length > 1
              ? t('onThisDay.shared', { stage, count: codes.length })
              : codes.length === 1
              ? t(show.stage === 'GF' ? 'onThisDay.won' : 'onThisDay.first', {
                  stage,
                  country: countryNameIn(codes[0], show.year),
                })
              : '';

          return (
            <li
              key={`${show.series}-${show.year}-${show.stage}`}
              className="w-[224px] flex-none snap-start 2cols:w-auto"
            >
              <HistoryLink
                to={historyPath({
                  kind: 'edition',
                  series: show.series,
                  year: show.year,
                })}
                stage={show.stage}
                className="grid grid-cols-[54px_minmax(0,1fr)] items-center gap-[11px] rounded-xl border border-white/10 bg-white/[0.06] py-[9px] pl-[9px] pr-3 transition-colors hover:bg-white/[0.11] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              >
                <EditionLogo
                  series={show.series}
                  year={show.year}
                  size="s"
                  city={show.city}
                  alt=""
                  lazy
                  className="size-[54px]"
                />
                <span className="min-w-0">
                  <b className="block truncate text-[13.5px] font-extrabold tracking-[-0.01em]">
                    {t('editionTitle', {
                      series: t(`series.${show.series}`),
                      year: show.year,
                    })}
                  </b>
                  <span className="block truncate text-[12px] font-semibold text-white/55">
                    {stage}
                  </span>
                  <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[12px] font-semibold text-white/70">
                    {codes.length === 1 && (
                      <img
                        src={getFlagPath(codes[0])}
                        alt=""
                        className="h-3 w-[18px] flex-none rounded-[2px] object-cover"
                      />
                    )}
                    <span className="truncate">{line}</span>
                  </span>
                </span>
              </HistoryLink>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default OnThisDay;
