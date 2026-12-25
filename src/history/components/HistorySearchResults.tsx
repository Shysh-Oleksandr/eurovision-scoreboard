'use client';
import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import { entryCodeOf, entrySegmentOf } from '../editionsData';
import { countryNameIn, countryNameNow } from '../names';
import { historyPath } from '../route';
import { HistorySearchResult, matchRange } from '../search';

import EditionLogo from './EditionLogo';
import HistoryLink from './HistoryLink';
import { HistoryRow } from './HistoryRow';

import { getFlagPath } from '@/helpers/getFlagPath';

/** The first entries shown before "All N entries". */
const FIRST_ENTRIES = 8;

/** `text` with the part matching `query` marked. */
const Marked: React.FC<{ text: string; query: string }> = ({ text, query }) => {
  const range = matchRange(text, query);

  if (!range) return <>{text}</>;

  return (
    <>
      {text.slice(0, range[0])}
      <mark className="bg-transparent font-extrabold text-[var(--accent)]">
        {text.slice(range[0], range[1])}
      </mark>
      {text.slice(range[1])}
    </>
  );
};

/**
 * Search results (.scratch/history/spec.md §8, mock state 2): countries
 * first, then entries as board rows, then editions; nothing found says
 * what search covers.
 */
const HistorySearchResults: React.FC<{
  result: HistorySearchResult;
  query: string;
}> = ({ result, query }) => {
  const t = useTranslations('history');
  const [allEntries, setAllEntries] = useState(false);
  const { pair, countries, entries, editions } = result;

  if (!pair && !countries.length && !entries.length && !editions.length) {
    return (
      <p className="py-10 text-[14px] font-semibold leading-[1.55] text-white/70">
        {t('search.nothing', { query: query.trim() })}
      </p>
    );
  }

  const shown = allEntries ? entries : entries.slice(0, FIRST_ENTRIES);
  const heading = (label: string, count: number) => (
    <h3 className="mb-2.5 mt-6 flex items-baseline gap-2 text-[15px] font-extrabold tracking-[-0.01em]">
      {label}
      <span className="text-[13px] font-semibold text-white/55">{count}</span>
    </h3>
  );

  return (
    <div className="pb-2" aria-live="polite">
      {pair && (
        <section>
          <h3 className="mb-2.5 mt-6 text-[15px] font-extrabold tracking-[-0.01em]">
            {t('search.theirVotes')}
          </h3>
          <HistoryLink
            to={historyPath({ kind: 'pair', a: pair.a, b: pair.b })}
            className="flex items-center gap-3 rounded-xl border border-white/15 bg-[var(--p-800)] px-3.5 py-3 transition-colors hover:bg-[var(--p-750)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          >
            <span className="flex flex-none">
              <img
                src={getFlagPath(pair.a)}
                alt=""
                className="h-5 w-[30px] rounded-[3px] object-cover"
              />
              <img
                src={getFlagPath(pair.b)}
                alt=""
                className="-ml-1.5 h-5 w-[30px] rounded-[3px] object-cover shadow-[0_0_0_2px_var(--p-800)]"
              />
            </span>
            <span className="min-w-0 flex-1">
              <b className="block truncate text-[14.5px] font-extrabold">
                {t('pair.title', {
                  a: countryNameNow(pair.a),
                  b: countryNameNow(pair.b),
                })}
              </b>
              <span className="block truncate text-[12.5px] font-semibold text-white/70">
                {t('search.theirVotesLine')}
              </span>
            </span>
            <ChevronRight
              className="size-5 flex-none text-[var(--accent)]"
              aria-hidden
            />
          </HistoryLink>
        </section>
      )}
      {countries.length > 0 && (
        <section>
          {heading(t('search.countries'), countries.length)}
          <ul className="flex flex-col gap-2">
            {countries.slice(0, 3).map((country) => (
              <li key={country.code}>
                <HistoryLink
                  to={historyPath({ kind: 'country', code: country.code })}
                  className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.06] px-3.5 py-2.5 transition-colors hover:bg-white/[0.11] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <img
                    src={getFlagPath(country.code)}
                    alt=""
                    className="h-5 w-[30px] flex-none rounded-[3px] object-cover"
                  />
                  <span className="min-w-0 flex-1">
                    <b className="block text-[14.5px] font-extrabold">
                      <Marked
                        text={countryNameNow(country.code)}
                        query={query}
                      />
                    </b>
                    <span className="block text-[12.5px] font-semibold text-white/70">
                      {[
                        country.esc
                          ? t('search.countryLine', {
                              entries: country.esc,
                              wins: country.wins,
                            })
                          : '',
                        country.jesc
                          ? t('search.juniorCount', { count: country.jesc })
                          : '',
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                  </span>
                  <ChevronRight
                    className="size-5 flex-none text-white/55"
                    aria-hidden
                  />
                </HistoryLink>
              </li>
            ))}
          </ul>
        </section>
      )}

      {entries.length > 0 && (
        <section>
          {heading(t('search.entries'), entries.length)}
          <ul className="flex flex-col gap-1.5">
            {shown.map((entry) => {
              const box = entry.disqualified
                ? t('edition.dq')
                : entry.place !== undefined
                ? entry.place
                : entry.nq
                ? t('search.nq')
                : '–';

              return (
                <li key={`${entry.series}-${entry.id}`}>
                  <HistoryLink
                    to={historyPath({
                      kind: 'edition',
                      series: entry.series,
                      year: entry.year,
                      entry: entrySegmentOf(entry.id),
                    })}
                    className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-x-3 gap-y-0.5 rounded-xl py-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent md:grid-cols-[52px_minmax(0,300px)_minmax(0,1fr)]"
                  >
                    <span className="text-[14px] font-extrabold tabular-nums">
                      {entry.year}
                      {entry.series === 'jesc' && (
                        <small className="block text-[11.5px] font-semibold text-white/55">
                          {t('seriesTab.jesc')}
                        </small>
                      )}
                    </span>
                    <HistoryRow
                      code={entryCodeOf(entry.id)}
                      name={countryNameIn(entry.code, entry.year)}
                      cap={box}
                      tone={
                        entry.place === 1
                          ? 'douze'
                          : entry.nq || entry.disqualified
                          ? 'out'
                          : 'jury'
                      }
                    />
                    <span className="col-start-2 min-w-0 truncate pl-3 text-[12px] font-semibold text-white/70 md:col-start-auto md:pl-0 md:text-[12.5px]">
                      <b className="font-bold text-white">
                        <Marked text={entry.artist} query={query} />
                      </b>
                      , <Marked text={entry.song} query={query} />
                    </span>
                  </HistoryLink>
                </li>
              );
            })}
          </ul>
          {entries.length > FIRST_ENTRIES && !allEntries && (
            <button
              type="button"
              onClick={() => setAllEntries(true)}
              className="mt-2 inline-flex items-center gap-1.5 rounded-md text-[13px] font-bold text-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            >
              {t('search.allEntries', { count: entries.length })}
              <ChevronRight className="size-[15px]" aria-hidden />
            </button>
          )}
        </section>
      )}

      {editions.length > 0 && (
        <section>
          {heading(t('search.editions'), editions.length)}
          <ul className="flex flex-col gap-1">
            {editions.slice(0, 6).map((edition) => {
              const winners = edition.winners.map(entryCodeOf);

              return (
                <li key={`${edition.series}-${edition.year}`}>
                  <HistoryLink
                    to={historyPath({
                      kind: 'edition',
                      series: edition.series,
                      year: edition.year,
                    })}
                    className="flex items-center gap-3 rounded-xl py-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    <EditionLogo
                      series={edition.series}
                      year={edition.year}
                      size="s"
                      city={edition.city}
                      alt=""
                      className="h-14 w-14 rounded-lg"
                    />
                    <span className="min-w-0">
                      <b className="block text-[14.5px] font-extrabold">
                        {t('editionTitle', {
                          series: t(`series.${edition.series}`),
                          year: edition.year,
                        })}
                      </b>
                      <span className="block text-[12.5px] font-semibold text-white/70">
                        <Marked text={edition.city} query={query} />,{' '}
                        {countryNameIn(edition.host, edition.year)}.{' '}
                        {edition.cancelled
                          ? t('front.cancelled')
                          : winners.length > 1
                          ? t('search.tied', {
                              countries: winners
                                .map((code) =>
                                  countryNameIn(code, edition.year),
                                )
                                .join(', '),
                            })
                          : t('search.winner', {
                              country: countryNameIn(
                                winners[0] ?? '',
                                edition.year,
                              ),
                            })}
                      </span>
                    </span>
                  </HistoryLink>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
};

export default HistorySearchResults;
