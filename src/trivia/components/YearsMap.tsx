'use client';
import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import { boardProgressOf, boardRows, boardYears } from '../boards/board';
import type { TriviaEdition, TriviaIndex } from '../triviaIndex';

import { getHostingCountryLogo } from '@/theme/hosting';

interface YearsMapProps {
  index: TriviaIndex;
  results: Record<string, number>;
  onOpen: (year: number) => void;
}

/**
 * Every final since 1975 as a tile, newest first, by decade: the host's
 * heart, the year and city, and how much of its scoreboard is filled (a
 * line in the accent; the points once complete).
 */
const YearsMap: React.FC<YearsMapProps> = ({ index, results, onOpen }) => {
  const t = useTranslations('trivia.boards');
  const years = useMemo(() => boardYears(index), [index]);
  const decades = useMemo(() => {
    const groups = new Map<number, TriviaEdition[]>();

    years.forEach((edition) => {
      const decade = Math.floor(edition.year / 10) * 10;
      const list = groups.get(decade);

      if (list) list.push(edition);
      else groups.set(decade, [edition]);
    });

    return [...groups.entries()];
  }, [years]);
  const complete = years.filter(
    (edition) =>
      boardProgressOf(boardRows(index, edition.year), results).complete,
  ).length;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-3.5 pb-[calc(16px+var(--modal-safe-bottom,0px))] pt-3 narrow-scrollbar 2cols:px-5 2cols:pt-4">
      <p className="max-w-[640px] text-[13.5px] font-semibold leading-[1.45] text-white/75">
        {t('intro')}
      </p>
      <p className="mt-1 text-[13px] font-bold text-white">
        {t('summary', { done: complete, total: years.length })}
      </p>
      {decades.map(([decade, editions]) => (
        <section key={decade} className="mt-5">
          <h3 className="mb-2 text-[14px] font-extrabold">
            {t('decade', { decade: String(decade) })}
          </h3>
          <ul className="grid grid-cols-2 gap-2 xs:grid-cols-3 2cols:grid-cols-4 md:grid-cols-5">
            {editions.map((edition) => {
              const progress = boardProgressOf(
                boardRows(index, edition.year),
                results,
              );
              const share = progress.rows ? progress.done / progress.rows : 0;

              return (
                <li key={edition.year}>
                  <button
                    type="button"
                    onClick={() => onOpen(edition.year)}
                    className={`flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-colors hover:bg-white/[0.11] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
                      progress.complete
                        ? 'border-accent/60 bg-white/[0.08]'
                        : 'border-white/10 bg-white/[0.06]'
                    }`}
                  >
                    <img
                      src={getHostingCountryLogo(edition.host).logo}
                      alt=""
                      width={32}
                      height={32}
                      loading="lazy"
                      className="size-8 flex-none object-contain"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1 text-[15px] font-extrabold tabular-nums">
                        {edition.year}
                        {progress.complete && (
                          <Check
                            className="size-3.5 text-accent"
                            strokeWidth={3}
                            aria-hidden="true"
                          />
                        )}
                      </span>
                      <span className="block truncate text-[11.5px] font-semibold text-white/65">
                        {progress.complete
                          ? t('tilePoints', { points: progress.points })
                          : progress.done > 0
                          ? t('tileProgress', {
                              done: progress.done,
                              rows: progress.rows,
                            })
                          : edition.city}
                      </span>
                      <span
                        className="mt-1 block h-[3px] overflow-hidden rounded-full bg-white/10"
                        aria-hidden="true"
                      >
                        <span
                          className="block h-full rounded-full bg-accent"
                          style={{ width: `${Math.round(share * 100)}%` }}
                        />
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
};

export default YearsMap;
