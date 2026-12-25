'use client';
import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo, useState } from 'react';

import { EditionSeries, EditionsIndex } from '../editionsData';
import { countryNameNow, countryNamesOf } from '../names';
import { historyPath } from '../route';
import { foldText } from '../search';
import { countriesOf } from '../stats/country';

import HistoryLink from './HistoryLink';

import { getFlagPath } from '@/helpers/getFlagPath';

/** Countries that no longer take part under their own code. */
const GONE = new Set(['YU', 'CS']);

/**
 * Every country, A to Z (.scratch/history/spec-v2.md §3, mock state 5),
 * built like a country result in search. The switch picks the series; the
 * filter matches any name a country competed under.
 */
const HistoryCountries: React.FC<{ index: EditionsIndex }> = ({ index }) => {
  const t = useTranslations('history');
  const [series, setSeries] = useState<EditionSeries>('esc');
  const [filter, setFilter] = useState('');
  const latest = Math.max(
    ...index.editions
      .filter((e) => e.series === series && !e.cancelled)
      .map((e) => e.year),
  );
  const first = Math.min(
    ...index.editions.filter((e) => e.series === series).map((e) => e.year),
  );
  const all = useMemo(
    () =>
      countriesOf(index, series).sort((a, b) =>
        countryNameNow(a.code).localeCompare(countryNameNow(b.code), 'en'),
      ),
    [index, series],
  );
  const needle = foldText(filter.trim());
  const shown = needle
    ? all.filter((c) =>
        countryNamesOf(c.code).some((name) => foldText(name).includes(needle)),
      )
    : all;

  return (
    <article>
      <header className="flex flex-col gap-3 2cols:flex-row 2cols:items-start 2cols:gap-[18px]">
        <div className="min-w-0 flex-1">
          <h2 className="text-[24px] font-extrabold leading-[1.1] tracking-[-0.03em] 2cols:text-[32px]">
            {t('countries.title')}
          </h2>
          <p className="mt-1.5 text-[12.5px] font-semibold leading-[1.45] text-white/70 2cols:text-[13.5px]">
            {t(
              series === 'esc'
                ? 'countries.summaryEsc'
                : 'countries.summaryJesc',
              { count: all.length, year: first },
            )}
          </p>
        </div>
        <div
          role="tablist"
          aria-label={t('front.seriesSwitch')}
          className="dp-sim-seg inline-flex flex-none gap-0.5 self-start rounded-xl p-[3px]"
        >
          {(['esc', 'jesc'] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={s === series}
              onClick={() => setSeries(s)}
              className={`${
                s === series ? 'is-on' : 'text-white/70 hover:text-white'
              } h-[32px] whitespace-nowrap rounded-[9px] px-3 text-[13px] font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent`}
            >
              {t(`seriesTab.${s}`)}
            </button>
          ))}
        </div>
      </header>

      <label className="dp-lib-search mt-4 flex h-[46px] max-w-[420px] items-center rounded-xl">
        <Search
          className="ml-3.5 size-[18px] flex-none text-[var(--accent)]"
          aria-hidden="true"
        />
        <input
          type="text"
          role="searchbox"
          autoComplete="off"
          spellCheck={false}
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          placeholder={t('countries.filter')}
          aria-label={t('countries.filter')}
          className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-[16px] font-semibold text-white outline-none placeholder:text-white/55 2cols:text-[15px]"
        />
      </label>

      {shown.length ? (
        <ul className="mt-4 grid gap-1.5 2cols:grid-cols-2 lg:grid-cols-4 lg:gap-2">
          {shown.map((c) => (
            <li key={c.code} className="min-w-0">
              <HistoryLink
                to={historyPath({
                  kind: 'country',
                  code: c.code,
                  ...(series === 'jesc' ? { series } : {}),
                })}
                className="flex min-w-0 items-center gap-3 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2.5 transition-colors hover:bg-white/[0.11] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              >
                <img
                  src={getFlagPath(c.code)}
                  alt=""
                  className="h-[23px] w-[34px] flex-none rounded-[4px] object-cover"
                />
                <span className="min-w-0">
                  <b
                    className={`block truncate text-[14px] font-extrabold ${
                      GONE.has(c.code) ? 'text-white/70' : ''
                    }`}
                  >
                    {countryNameNow(c.code)}
                  </b>
                  <span className="block truncate text-[12px] font-semibold text-white/70">
                    {t('countries.line', {
                      entries: c.appearances,
                      wins: c.wins,
                      years:
                        c.last >= latest
                          ? t('countries.since', { year: c.first })
                          : c.first === c.last
                          ? String(c.first)
                          : `${c.first}–${c.last}`,
                    })}
                  </span>
                </span>
              </HistoryLink>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-8 text-[14px] font-semibold text-white/70">
          {t('countries.nothing', { query: filter.trim() })}
        </p>
      )}
    </article>
  );
};

export default HistoryCountries;
