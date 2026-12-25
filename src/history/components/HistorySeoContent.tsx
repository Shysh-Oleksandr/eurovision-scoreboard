import React from 'react';

import {
  EditionFile,
  EditionSeries,
  EditionStage,
  entryIdOfSegment,
  entrySegmentOf,
} from '../editionsData';
import { splitFactText } from '../factText';
import { countryNameIn, countryNameNow } from '../names';
import { historyPath } from '../route';
import { countryPageSeries } from '../routeExists';
import type { HistoryPageData } from '../seo';
import { countriesOf, countryStats } from '../stats/country';
import { CountryRecord, EntryRecord, seriesRecords } from '../stats/records';
import {
  pairDirection,
  pairMeetings,
  relationships,
} from '../stats/relationships';
import type { GivenPoints } from '../stats/votesView';
import { HistoryStory, sourcesOf } from '../stories';

/**
 * A History page as plain text, rendered on the server: what crawlers and
 * answer engines read (they don't run JavaScript), and what a slow load
 * shows for a moment before the page itself mounts (it fades in late, like
 * the home page's intro, `.dp-home-intro`). English, like the site's
 * metadata. Website only.
 */

const SERIES_NAME = { esc: 'Eurovision', jesc: 'Junior Eurovision' } as const;
const STAGE_NAME: Record<EditionStage, string> = {
  SF1: 'Semi-final 1',
  SF2: 'Semi-final 2',
  GF: 'Final',
};

const Frame: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <main className="dp-home-intro fixed inset-0 overflow-y-auto px-5 py-8 text-white">
    <div className="mx-auto max-w-[760px] text-[14px] font-semibold leading-[1.6] text-white/80 [&_a]:underline [&_a]:underline-offset-2 [&_h1]:text-[26px] [&_h1]:font-extrabold [&_h1]:leading-tight [&_h1]:text-white [&_h2]:mt-6 [&_h2]:text-[18px] [&_h2]:font-extrabold [&_h2]:text-white">
      <nav className="mb-3 flex gap-4 text-[13px]">
        <a href="/history">History</a>
        <a href="/">DouzePoints</a>
      </nav>
      {children}
      <p className="mt-8 text-[12px] text-white/60">
        Data from the Unofficial Eurovision Song Contest Dataset
        (EurovisionAPI). Logos © EBU. DouzePoints is an unofficial fan project,
        not affiliated with or endorsed by the EBU.
      </p>
    </div>
  </main>
);

const stageName = (stage: EditionStage, edition: EditionFile) =>
  stage === 'SF1' && !edition.rounds.some((r) => r.stage === 'SF2')
    ? 'Semi-final'
    : STAGE_NAME[stage];

const ordinal = (n: number) => {
  const tens = n % 100;
  const suffix =
    tens >= 11 && tens <= 13
      ? 'th'
      : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ??
        'th';

  return `${n}${suffix}`;
};

/** The page's facts, their countries linked. */
const Facts: React.FC<{
  facts?: string[];
  story?: HistoryStory;
  series: EditionSeries;
  nameOf: (code: string) => string;
}> = ({ facts, story, series, nameOf }) =>
  facts?.length || story ? (
    <>
      <h2>Worth knowing</h2>
      <ul>
        {story && (
          <li>
            {story.text.en} Source:{' '}
            {sourcesOf(story).map(({ name, url }, i) => (
              <React.Fragment key={url}>
                {i > 0 && ', '}
                <a href={url}>{name}</a>
              </React.Fragment>
            ))}
          </li>
        )}
        {facts?.map((fact) => (
          <li key={fact}>
            {splitFactText(fact).map((part) =>
              'text' in part ? (
                part.text
              ) : 'year' in part ? (
                part.year
              ) : (
                <a
                  key={part.at}
                  href={historyPath({
                    kind: 'country',
                    code: part.code,
                    ...(series === 'jesc' ? { series } : {}),
                  })}
                >
                  {nameOf(part.code)}
                </a>
              ),
            )}
          </li>
        ))}
      </ul>
    </>
  ) : null;

const HistorySeoContent: React.FC<{ data: HistoryPageData }> = ({ data }) => {
  const { route, index, summary, edition, votes } = data;

  if (route.kind === 'front') {
    const editions = [...index.editions]
      .filter((e) => e.series === route.series)
      .reverse();

    return (
      <Frame>
        <h1>{SERIES_NAME[route.series]} history</h1>
        <p>
          {route.series === 'esc'
            ? 'Every Eurovision Song Contest since 1956: the results, the songs and who gave whom 12 points.'
            : 'Every Junior Eurovision Song Contest since 2003: the results and the songs.'}{' '}
          <a href={route.series === 'esc' ? '/history/jesc' : '/history'}>
            {route.series === 'esc' ? 'Junior Eurovision' : 'Eurovision'}
          </a>
        </p>
        <ul>
          {editions.map((e) => {
            const winners = index.entries.filter((x) =>
              e.winners.includes(x.id),
            );

            return (
              <li key={e.year}>
                <a
                  href={historyPath({
                    kind: 'edition',
                    series: e.series,
                    year: e.year,
                  })}
                >
                  {SERIES_NAME[e.series]} {e.year}
                </a>
                , {e.city}:{' '}
                {e.cancelled
                  ? 'cancelled'
                  : `${winners
                      .map(
                        (w) =>
                          `${countryNameIn(w.code, e.year)} (${w.artist}, ${
                            w.song
                          })`,
                      )
                      .join(', ')} won`}
              </li>
            );
          })}
        </ul>
      </Frame>
    );
  }

  if (route.kind === 'country') {
    const series = countryPageSeries(index, route.code, route.series);
    const stats = countryStats(index, route.code, series, votes ?? null);
    const name = countryNameNow(route.code);
    const other = series === 'esc' ? 'jesc' : 'esc';
    const hasOther = index.entries.some(
      (e) => e.series === other && e.code === route.code,
    );
    const voteList = (direction: 'gives' | 'gets') =>
      votes
        ? relationships(votes, route.code, direction, 'combined').slice(0, 5)
        : [];

    return (
      <Frame>
        <h1>
          {name} at {SERIES_NAME[series]}
        </h1>
        <p>
          {name} has taken part {stats.appearances} times since {stats.debut}
          {stats.wins.length
            ? `, winning in ${stats.wins.join(', ')}`
            : ', without a win so far'}
          .{' '}
          {stats.hosted.length > 0 &&
            `It hosted in ${stats.hosted
              .map((h) => `${h.year} (${h.city})`)
              .join(', ')}. `}
          {stats.best &&
            stats.worst &&
            `Best place: ${ordinal(stats.best.place)}. Worst place: ${ordinal(
              stats.worst.place,
            )}. `}
          {stats.average &&
            `Average place in the final: ${stats.average.place} over ${stats.average.finals} finals. `}
          {stats.semiFinals &&
            stats.semiFinals.entered > 0 &&
            `Qualified from ${stats.semiFinals.qualified} of ${stats.semiFinals.entered} semi-finals since 2004.`}{' '}
          {hasOther && (
            <a
              href={historyPath({
                kind: 'country',
                code: route.code,
                ...(other === 'jesc' ? { series: other } : {}),
              })}
            >
              {name} at {SERIES_NAME[other]}
            </a>
          )}
        </p>
        <Facts facts={data.facts} series={series} nameOf={countryNameNow} />
        {series === 'esc' && votes && (
          <>
            <h2>Gives most points to</h2>
            <ul>
              {voteList('gives').map((r) => (
                <li key={r.code}>
                  <a
                    href={historyPath({
                      kind: 'pair',
                      a: route.code,
                      b: r.code,
                    })}
                  >
                    {countryNameNow(r.code)}
                  </a>
                  : {r.average} points a meeting, {r.points} points in{' '}
                  {r.meetings} meetings, 12 points {r.twelves} times
                </li>
              ))}
            </ul>
            <h2>Gets most points from</h2>
            <ul>
              {voteList('gets').map((r) => (
                <li key={r.code}>
                  {r.code === 'WW' ? (
                    countryNameNow(r.code)
                  ) : (
                    <a
                      href={historyPath({
                        kind: 'pair',
                        a: route.code,
                        b: r.code,
                      })}
                    >
                      {countryNameNow(r.code)}
                    </a>
                  )}
                  : {r.average} points a meeting, {r.points} points in{' '}
                  {r.meetings} meetings, 12 points {r.twelves} times
                </li>
              ))}
            </ul>
          </>
        )}
        <h2>Every entry</h2>
        <ul>
          {stats.entries.map((e) => (
            <li key={e.id}>
              <a
                href={historyPath({
                  kind: 'edition',
                  series: e.series,
                  year: e.year,
                  entry: entrySegmentOf(e.id),
                })}
              >
                {SERIES_NAME[e.series]} {e.year}
              </a>
              : {e.artist}, “{e.song}”,{' '}
              {e.disqualified
                ? 'disqualified'
                : e.place !== undefined
                ? `${ordinal(e.place)} in the final${
                    e.points !== undefined ? ` with ${e.points} points` : ''
                  }`
                : e.nq
                ? 'out in the semi-final'
                : 'no final'}
            </li>
          ))}
        </ul>
      </Frame>
    );
  }

  if (route.kind === 'countries') {
    return (
      <Frame>
        <h1>Every country at Eurovision and Junior Eurovision</h1>
        {(['esc', 'jesc'] as const).map((series) => (
          <React.Fragment key={series}>
            <h2>{SERIES_NAME[series]}</h2>
            <ul>
              {countriesOf(index, series)
                .sort((a, b) =>
                  countryNameNow(a.code).localeCompare(countryNameNow(b.code)),
                )
                .map((c) => (
                  <li key={c.code}>
                    <a
                      href={historyPath({
                        kind: 'country',
                        code: c.code,
                        ...(series === 'jesc' &&
                        index.entries.some(
                          (e) => e.series === 'esc' && e.code === c.code,
                        )
                          ? { series }
                          : {}),
                      })}
                    >
                      {countryNameNow(c.code)}
                    </a>
                    : {c.appearances} entries, {c.wins} wins, {c.first}–{c.last}
                  </li>
                ))}
            </ul>
          </React.Fragment>
        ))}
      </Frame>
    );
  }

  if (route.kind === 'pair') {
    const meetings = votes ? pairMeetings(votes, route.a, route.b) : [];
    const nameA = countryNameNow(route.a);
    const nameB = countryNameNow(route.b);
    const given = (g: GivenPoints | null) =>
      !g
        ? '–'
        : g.jury !== undefined || g.televote !== undefined
        ? `${g.total} (jury ${g.jury ?? 0}, televote ${g.televote ?? 0})`
        : String(g.total);

    return (
      <Frame>
        <h1>
          {nameA} and {nameB} at Eurovision
        </h1>
        <p>
          <a href={historyPath({ kind: 'country', code: route.a })}>{nameA}</a>{' '}
          and{' '}
          <a href={historyPath({ kind: 'country', code: route.b })}>{nameB}</a>{' '}
          met {meetings.length} times in finals and semi-finals.{' '}
          {(['aToB', 'bToA'] as const).map((dir) => {
            const d = pairDirection(meetings, dir, 'combined');
            const [from, to] = dir === 'aToB' ? [nameA, nameB] : [nameB, nameA];

            return d.meetings
              ? `${from} gave ${to} ${d.average} points a meeting since 1975 and 12 points ${d.twelves} times. `
              : '';
          })}
        </p>
        <ul>
          {meetings.map((m) => (
            <li key={`${m.year}-${m.stage}`}>
              {m.year} {STAGE_NAME[m.stage]}: {nameA} gave {nameB}{' '}
              {given(m.aToB)}; {nameB} gave {nameA} {given(m.bToA)}
            </li>
          ))}
        </ul>
      </Frame>
    );
  }

  if (route.kind === 'records') {
    const records = seriesRecords(index, route.series, votes ?? null);
    const entryLine = (r: EntryRecord) =>
      `${countryNameIn(r.entry.code, r.entry.year)}, ${r.entry.year}, ${
        r.entry.artist
      }, “${r.entry.song}”: ${r.value}`;
    const countryLine = (r: CountryRecord) =>
      `${countryNameNow(r.code)}: ${r.value}${
        r.years.length ? ` (${r.years.join(', ')})` : ''
      }`;
    const block = (title: string, lines: string[]) =>
      lines.length > 0 && (
        <React.Fragment key={title}>
          <h2>{title}</h2>
          <ol>
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        </React.Fragment>
      );

    return (
      <Frame>
        <h1>{SERIES_NAME[route.series]} records</h1>
        {block('Most wins', records.mostWins.map(countryLine))}
        {block('Most appearances', records.mostAppearances.map(countryLine))}
        {block(
          'Most appearances without a win',
          records.mostAppearancesWithoutWin.map(countryLine),
        )}
        {block(
          'Longest wait between wins',
          records.longestWait.map(countryLine),
        )}
        {block(
          'Nul points in a final',
          records.nulPoints.finals.map(entryLine),
        )}
        {block(
          'Nul points in a semi-final',
          records.nulPoints.semiFinals.map(entryLine),
        )}
        {records.eras.map((era) => {
          const label =
            era.era.until >= 9999
              ? `${era.era.from} on`
              : `${era.era.from}–${era.era.until}`;

          return (
            <React.Fragment key={era.era.id}>
              {block(
                `Highest winning score, ${label}`,
                era.highestWinning.map(entryLine),
              )}
              {block(
                `Biggest winning margin, ${label}`,
                era.biggestMargin.map(entryLine),
              )}
              {era.mostTwelves &&
                block(
                  `Most 12 points in one show, ${label}`,
                  era.mostTwelves.map(entryLine),
                )}
            </React.Fragment>
          );
        })}
      </Frame>
    );
  }

  // Countries, two countries and records: issue 26.
  if (route.kind !== 'edition' || !summary || !edition) return null;
  const title = `${SERIES_NAME[route.series]} ${route.year}`;
  const entryById = new Map(edition.entries.map((e) => [e.id, e]));
  const entry = route.entry
    ? entryById.get(entryIdOfSegment(route.year, route.entry))
    : undefined;
  const editionPath = historyPath({
    kind: 'edition',
    series: route.series,
    year: route.year,
  });

  if (entry) {
    const name = countryNameIn(entry.code, route.year);

    return (
      <Frame>
        <h1>
          {name} at {title}
        </h1>
        <p>
          {entry.artist}, “{entry.song}”, at <a href={editionPath}>{title}</a>{' '}
          in {summary.city}.
        </p>
        {edition.rounds.map((round) => {
          const result = round.results.find((r) => r.id === entry.id);

          if (!result) return null;
          const twelves = Object.entries(round.ballots)
            .map(([channel, byVoter]) => ({
              channel,
              from: Object.entries(byVoter ?? {})
                .filter(([, ballot]) => ballot[entry.code] === 12)
                .map(([voter]) => countryNameIn(voter, route.year)),
            }))
            .filter((x) => x.from.length);

          return (
            <section key={round.stage}>
              <h2>{stageName(round.stage, edition)}</h2>
              <p>
                {result.place !== undefined ? `Place ${result.place}` : ''}
                {result.points !== undefined ? `, ${result.points} points` : ''}
                {round.channels.length
                  ? ` (${round.channels
                      .map((c) => `${c} ${result[c] ?? 0}`)
                      .join(', ')})`
                  : ''}
                . Sang {result.running}.
              </p>
              {twelves.map((x) => (
                <p key={x.channel}>
                  12 points{x.channel === 'total' ? '' : ` (${x.channel})`} from{' '}
                  {x.from.join(', ')}.
                </p>
              ))}
            </section>
          );
        })}
        <Facts
          facts={data.facts}
          story={data.story}
          series={route.series}
          nameOf={(code) => countryNameIn(code, route.year)}
        />
      </Frame>
    );
  }

  return (
    <Frame>
      <h1>{title}</h1>
      <p>
        {[summary.arena, summary.city, countryNameIn(summary.host, route.year)]
          .filter(Boolean)
          .join(', ')}
        {summary.date ? `, ${summary.date}` : ''}.
        {summary.slogan ? ` Slogan: ${summary.slogan}.` : ''}
        {summary.cancelled ? ' Cancelled.' : ''}
      </p>
      <Facts
        facts={data.facts}
        story={data.story}
        series={route.series}
        nameOf={(code) => countryNameIn(code, route.year)}
      />
      {summary.cancelled ? (
        <ul>
          {edition.entries.map((e) => (
            <li key={e.id}>
              <a
                href={historyPath({
                  ...route,
                  entry: entrySegmentOf(e.id),
                })}
              >
                {countryNameIn(e.code, route.year)}
              </a>
              : {e.artist}, “{e.song}”
            </li>
          ))}
        </ul>
      ) : (
        [...edition.rounds].reverse().map((round) => (
          <section key={round.stage}>
            <h2>{stageName(round.stage, edition)}</h2>
            <ol>
              {[...round.results]
                .sort(
                  (a, b) =>
                    (a.place ?? 999) - (b.place ?? 999) ||
                    a.running - b.running,
                )
                .map((result) => {
                  const e = entryById.get(result.id);

                  if (!e) return null;

                  return (
                    <li key={result.id}>
                      {result.place !== undefined ? `${result.place}. ` : ''}
                      <a
                        href={historyPath({
                          ...route,
                          entry: entrySegmentOf(e.id),
                        })}
                      >
                        {countryNameIn(e.code, route.year)}
                      </a>
                      : {e.artist}, “{e.song}”
                      {result.points !== undefined
                        ? `, ${result.points} points`
                        : ''}
                      {round.channels.length
                        ? ` (${round.channels
                            .map((c) => `${c} ${result[c] ?? 0}`)
                            .join(', ')})`
                        : ''}
                    </li>
                  );
                })}
            </ol>
          </section>
        ))
      )}
    </Frame>
  );
};

export default HistorySeoContent;
