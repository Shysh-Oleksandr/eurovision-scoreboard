'use client';
import { LayoutGrid, List, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo, useRef, useState } from 'react';

import {
  BallotChannel,
  EditionChannel,
  EditionFile,
  EditionRound,
  EditionSeries,
  EditionStage,
  EditionSummary,
  entrySegmentOf,
} from '../editionsData';
import { hasFansNumbers } from '../fans';
import { countryNameIn } from '../names';
import { closeHistoryEntry, stageAskedFor } from '../navigation';
import { historyPath } from '../route';
import { factsOfEdition } from '../stats/facts';
import { storyOfEdition } from '../stories';
import {
  useEdition,
  useFormatDate,
  useHistoryFacts,
  useHistoryStories,
} from '../useHistoryData';
import { votingEraOf } from '../votingEras';

import EditionActions from './EditionActions';
import EditionGrid, { GRID_CHANNELS, gridFits } from './EditionGrid';
import EditionLogo from './EditionLogo';
import { EntryPanel, EntrySheet } from './HistoryEntry';
import HistoryFacts from './HistoryFacts';
import { FansView } from './HistoryFans';
import HistoryLink from './HistoryLink';
import { HistoryRow, PlaceBadge } from './HistoryRow';
import { useElementWidth } from './useElementWidth';
import { useStageLabel } from './useStageLabel';

import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';
import { useMediaQuery } from '@/hooks/useMediaQuery';

interface HistoryEditionProps {
  summary: EditionSummary;
  /** The open entry's URL segment. */
  entry?: string;
}

/**
 * An edition (.scratch/history/spec.md §6, mock states 3 and 5): the facts
 * in plain sentences, how that year's votes worked, then each stage's
 * results as the theme's board rows. Rows open their entry.
 */
const HistoryEdition: React.FC<HistoryEditionProps> = ({ summary, entry }) => {
  const t = useTranslations('history');
  const state = useEdition(summary.series, summary.year);
  // The facts stand above the results: all come at once, so nothing jumps.
  const facts = useHistoryFacts();
  const stories = useHistoryStories();
  const ready =
    state.status === 'ready' &&
    facts.status !== 'loading' &&
    stories.status !== 'loading';

  if (state.status === 'failed') {
    return (
      <p className="py-10 text-[14px] font-semibold text-white/70">
        {t('loadFailed')}
      </p>
    );
  }

  return (
    <EditionView
      key={`${summary.series}-${summary.year}`}
      summary={summary}
      edition={ready ? state.edition : null}
      entry={entry}
    />
  );
};

const EditionView: React.FC<{
  summary: EditionSummary;
  edition: EditionFile | null;
  entry?: string;
}> = ({ summary, edition, entry }) => {
  const t = useTranslations('history');
  const formatDate = useFormatDate();
  const stageLabel = useStageLabel();
  // The Final first, or the show On this day pointed at.
  const [stage, setStage] = useState<EditionStage>(() => {
    const asked = stageAskedFor();

    return summary.stages.find((s) => s === asked) ?? 'GF';
  });
  const [view, setView] = useState<'results' | 'grid' | 'fans'>('results');
  const [gridChannel, setGridChannel] = useState<BallotChannel>('jury');
  const wide = useMediaQuery('(min-width: 1024px)');
  const bodyRef = useRef<HTMLDivElement>(null);
  const bodyWidth = useElementWidth(bodyRef);
  const { series, year } = summary;
  const factsState = useHistoryFacts();
  const storiesState = useHistoryStories();
  const facts = useMemo(
    () =>
      factsState.status === 'ready'
        ? factsOfEdition(factsState.facts, series, year)
        : [],
    [factsState, series, year],
  );
  const round = edition?.rounds.find((r) => r.stage === stage);
  const era = votingEraOf(series, year, summary.cancelled);
  const title = t('editionTitle', { series: t(`series.${series}`), year });
  const editionPath = historyPath({ kind: 'edition', series, year });
  const open = entry
    ? edition?.entries.find((e) => entrySegmentOf(e.id) === entry)
    : undefined;
  const closeEntry = () => closeHistoryEntry(editionPath);

  // The grid: Eurovision stages with ballots, only where it fits whole.
  const gridChannels = round
    ? GRID_CHANNELS.filter((channel) => round.ballots[channel])
    : [];
  const canGrid =
    series === 'esc' &&
    !!round &&
    gridChannels.length > 0 &&
    gridFits(round, bodyWidth);
  const showGrid = view === 'grid' && canGrid;
  // Fans vs reality: the final of an edition the app has a lineup for.
  const canFans = stage === 'GF' && hasFansNumbers(series, year);
  const showFans = view === 'fans' && canFans;
  const activeGridChannel = gridChannels.includes(gridChannel)
    ? gridChannel
    : gridChannels[0];

  const place = [summary.arena, summary.city].filter(Boolean).join(', ');
  const hostLink = (
    <HistoryLink
      to={historyPath({
        kind: 'country',
        code: summary.host,
        ...(series === 'jesc' ? { series } : {}),
      })}
      className="underline decoration-white/20 underline-offset-[3px] transition-colors hover:text-white hover:decoration-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
    >
      {countryNameIn(summary.host, year)}
    </HistoryLink>
  );
  const date = round?.date ?? summary.date;
  const panel = !!open && !!edition && wide;

  return (
    <>
      <div
        className={
          panel
            ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-6'
            : ''
        }
      >
        <div ref={bodyRef} className="min-w-0">
          <header className="flex items-start gap-3 2cols:gap-[18px]">
            <EditionLogo
              series={series}
              year={year}
              size="l"
              city={summary.city}
              alt=""
              className="h-[72px] w-[72px] 2cols:h-[108px] 2cols:w-[108px]"
            />
            <div className="min-w-0">
              <h2 className="text-[22px] font-extrabold leading-[1.15] tracking-[-0.025em] text-balance 2cols:text-[28px]">
                {title}
              </h2>
              <p className="mt-1 text-[12.5px] font-semibold leading-[1.5] text-white/70 2cols:mt-1.5 2cols:text-[13.5px]">
                {place ? `${place}, ` : ''}
                {hostLink}.
                {date &&
                  !summary.cancelled &&
                  ` ${t('edition.stageOn', {
                    stage: stageLabel(stage, summary.stages),
                    date: formatDate(date),
                  })}`}
                {summary.slogan &&
                  ` ${t('edition.slogan', { slogan: summary.slogan })}`}
                {summary.onBehalfOf &&
                  ` ${t('edition.onBehalfOf', {
                    country: countryNameIn(summary.onBehalfOf, year),
                  })}`}
              </p>
              <p className="mt-1 text-[12.5px] font-semibold leading-[1.5] text-white/55 2cols:text-[13.5px]">
                {t(`era.${era}`, { count: edition?.entries.length ?? 0 })}
              </p>
            </div>
          </header>

          <EditionActions summary={summary} />

          {edition && (
            <HistoryFacts
              facts={facts}
              story={
                storiesState.status === 'ready'
                  ? storyOfEdition(storiesState.stories, series, year)
                  : undefined
              }
              series={series}
              nameOf={(code) => countryNameIn(code, year)}
              limit={3}
              className="mt-5"
            />
          )}

          {summary.cancelled ? (
            edition && (
              <ChosenSongs
                edition={edition}
                entry={entry}
                editionPath={editionPath}
              />
            )
          ) : (
            <>
              {/* Hidden until the facts above it are in, so it doesn't jump. */}
              <div
                className={`mt-[18px] flex flex-wrap items-center gap-2.5 ${
                  edition ? '' : 'invisible'
                }`}
              >
                {summary.stages.length > 1 && (
                  <div
                    role="tablist"
                    aria-label={t('edition.stagesLabel')}
                    className="dp-sim-seg flex w-max max-w-full gap-0.5 overflow-x-auto rounded-xl p-[3px] [scrollbar-width:none]"
                  >
                    {summary.stages.map((s) => (
                      <button
                        key={s}
                        type="button"
                        role="tab"
                        aria-selected={s === stage}
                        onClick={() => setStage(s)}
                        className={`${
                          s === stage
                            ? 'is-on'
                            : 'text-white/70 hover:text-white'
                        } h-[34px] flex-none whitespace-nowrap rounded-[9px] px-3.5 text-[13px] font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent`}
                      >
                        {stageLabel(s, summary.stages)}
                      </button>
                    ))}
                  </div>
                )}
                <span className="flex-1" />
                {showGrid && gridChannels.length > 1 && (
                  <Segmented
                    label={t('grid.channel')}
                    value={activeGridChannel}
                    options={gridChannels.map((channel) => ({
                      value: channel,
                      label: t(`edition.channels.${channel}`),
                    }))}
                    onChange={(value) => setGridChannel(value as BallotChannel)}
                  />
                )}
                {(canGrid || canFans) && (
                  <Segmented
                    label={t('grid.view')}
                    value={showGrid ? 'grid' : showFans ? 'fans' : 'results'}
                    options={[
                      {
                        value: 'results',
                        label: t('grid.results'),
                        icon: <List className="size-[15px]" aria-hidden />,
                      },
                      ...(canGrid
                        ? [
                            {
                              value: 'grid',
                              label: t('grid.grid'),
                              icon: (
                                <LayoutGrid
                                  className="size-[15px]"
                                  aria-hidden
                                />
                              ),
                            },
                          ]
                        : []),
                      ...(canFans
                        ? [
                            {
                              value: 'fans',
                              label: t('fans.view'),
                              icon: (
                                <Users className="size-[15px]" aria-hidden />
                              ),
                            },
                          ]
                        : []),
                    ]}
                    onChange={(value) =>
                      setView(value as 'results' | 'grid' | 'fans')
                    }
                  />
                )}
              </div>
              {edition &&
                round &&
                (showFans ? (
                  <FansView
                    edition={edition}
                    entry={entry}
                    editionPath={editionPath}
                  />
                ) : showGrid && activeGridChannel ? (
                  <EditionGrid
                    edition={edition}
                    round={round}
                    channel={activeGridChannel}
                    entry={entry}
                    editionPath={editionPath}
                  />
                ) : (
                  <StageResults
                    edition={edition}
                    round={round}
                    stages={summary.stages}
                    entry={entry}
                    editionPath={editionPath}
                  />
                ))}
            </>
          )}
        </div>
        {panel && open && edition && (
          <EntryPanel edition={edition} entry={open} onClose={closeEntry} />
        )}
      </div>
      {!wide && open && edition && (
        <EntrySheet edition={edition} entry={open} onClose={closeEntry} />
      )}
    </>
  );
};

/** A segmented switch in the simulation's well (`dp-sim-seg`). */
const Segmented: React.FC<{
  label: string;
  value: string;
  options: { value: string; label: string; icon?: React.ReactNode }[];
  onChange: (value: string) => void;
}> = ({ label, value, options, onChange }) => (
  <div
    role="tablist"
    aria-label={label}
    className="dp-sim-seg flex flex-none gap-0.5 rounded-xl p-[3px]"
  >
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        role="tab"
        aria-selected={option.value === value}
        onClick={() => onChange(option.value)}
        className={`${
          option.value === value ? 'is-on' : 'text-white/70 hover:text-white'
        } inline-flex h-[34px] items-center gap-1.5 whitespace-nowrap rounded-[9px] px-3 text-[13px] font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent`}
      >
        {option.icon}
        {option.label}
      </button>
    ))}
  </div>
);

/** The results' columns on wide screens, by the number of channels (literal for Tailwind). */
const COLUMNS = [
  'md:grid-cols-[28px_minmax(0,260px)_minmax(0,1fr)]',
  'md:grid-cols-[28px_minmax(0,260px)_minmax(0,1fr)_76px]',
  'md:grid-cols-[28px_minmax(0,260px)_minmax(0,1fr)_76px_76px]',
  'md:grid-cols-[28px_minmax(0,260px)_minmax(0,1fr)_76px_76px_76px]',
];

/** One stage's results by place (spec §6: results view). */
const StageResults: React.FC<{
  edition: EditionFile;
  round: EditionRound;
  stages: EditionStage[];
  entry?: string;
  editionPath: string;
}> = ({ edition, round, stages, entry, editionPath }) => {
  const t = useTranslations('history');
  const look = useBoardRowLook();
  const stageLabel = useStageLabel();
  const { series, year } = edition;
  const entryById = useMemo(
    () => new Map(edition.entries.map((e) => [e.id, e])),
    [edition],
  );
  const finalists = useMemo(
    () =>
      new Set(
        edition.rounds
          .find((r) => r.stage === 'GF')
          ?.results.map((r) => r.id) ?? [],
      ),
    [edition],
  );
  const disqualified =
    edition.rounds.find((r) => r.stage === 'GF')?.disqualified ?? [];
  const rows = [...round.results].sort(
    (a, b) =>
      (a.place ?? Number.MAX_SAFE_INTEGER) -
        (b.place ?? Number.MAX_SAFE_INTEGER) || a.running - b.running,
  );
  const { channels } = round;
  const columns = COLUMNS[Math.min(channels.length, 3)];
  const unpublished = rows.every((r) => r.points === undefined);

  const linkTo = (id: string) =>
    historyPath({ kind: 'edition', series, year, entry: entrySegmentOf(id) });

  return (
    <div className="mt-3.5">
      {channels.length > 0 && (
        <div
          className={`hidden gap-3 pb-1.5 text-[12px] font-bold text-white/55 md:grid ${columns}`}
          aria-hidden
        >
          <span />
          <span>{t('edition.columns.country')}</span>
          <span>{t('edition.columns.song')}</span>
          {channels.map((channel) => (
            <span key={channel} className="truncate text-right">
              {t(`edition.channels.${channel}`)}
            </span>
          ))}
        </div>
      )}
      <ol className="flex flex-col gap-1 md:gap-1.5">
        {rows.map((result) => {
          const item = entryById.get(result.id);

          if (!item) return null;
          const out =
            round.stage !== 'GF' &&
            !finalists.has(result.id) &&
            !disqualified.includes(result.id);
          const winner = round.stage === 'GF' && result.place === 1;
          const name = countryNameIn(item.code, year);

          return (
            <li key={result.id}>
              <HistoryLink
                to={linkTo(result.id)}
                replace={!!entry}
                over={editionPath}
                aria-current={
                  entry === entrySegmentOf(result.id) ? 'page' : undefined
                }
                className={`group grid grid-cols-[28px_minmax(0,1fr)] items-center gap-x-2.5 gap-y-0.5 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent md:gap-x-3 ${columns}`}
              >
                <PlaceBadge look={look}>{result.place ?? ''}</PlaceBadge>
                <HistoryRow
                  code={item.code}
                  name={name}
                  cap={
                    unpublished
                      ? winner
                        ? t('country.place', { place: 1 })
                        : '–'
                      : result.points ?? '–'
                  }
                  tone={winner ? 'douze' : out ? 'out' : 'jury'}
                  selected={entry === entrySegmentOf(result.id)}
                  look={look}
                  className="transition-[box-shadow,transform] group-hover:-translate-y-px group-hover:shadow-[0_2px_8px_rgb(0_0_0/25%)]"
                />
                <span className="col-start-2 min-w-0 truncate pl-3.5 text-[12px] font-semibold text-white/70 md:col-start-auto md:pl-0 md:text-[12.5px]">
                  <b className="font-bold text-white">{item.artist}</b>,{' '}
                  {item.song}
                </span>
                {channels.map((channel: EditionChannel) => (
                  <span
                    key={channel}
                    className="hidden text-right text-[13px] font-bold tabular-nums text-white/70 md:block"
                  >
                    {result[channel] ?? ''}
                  </span>
                ))}
              </HistoryLink>
            </li>
          );
        })}
      </ol>

      {round.stage === 'GF' && disqualified.length > 0 && (
        <div className="mt-3 border-t border-white/10 pt-3">
          {disqualified.map((id) => {
            const item = entryById.get(id);
            const from = edition.rounds.find(
              (r) => r.stage !== 'GF' && r.results.some((x) => x.id === id),
            );

            if (!item) return null;

            return (
              <HistoryLink
                key={id}
                to={linkTo(id)}
                replace={!!entry}
                over={editionPath}
                className="grid grid-cols-[28px_minmax(0,1fr)] items-center gap-x-2.5 gap-y-1 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent md:grid-cols-[28px_minmax(0,260px)_minmax(0,1fr)] md:gap-x-3"
              >
                <PlaceBadge look={look} />
                <HistoryRow
                  code={item.code}
                  name={countryNameIn(item.code, year)}
                  cap={t('edition.dq')}
                  tone="out"
                  selected={entry === entrySegmentOf(id)}
                  look={look}
                />
                <span className="col-start-2 text-[12px] font-semibold leading-[1.45] text-white/55 md:col-start-auto md:text-[12.5px]">
                  <b className="font-bold text-white/80">{item.artist}</b>,{' '}
                  {item.song}.{' '}
                  {from
                    ? t('edition.dqLine', {
                        stage: stageLabel(from.stage, stages),
                      })
                    : t('edition.dqLineFinal')}
                </span>
              </HistoryLink>
            );
          })}
        </div>
      )}
    </div>
  );
};

/** 2020: the songs chosen for a contest that didn't happen. */
const ChosenSongs: React.FC<{
  edition: EditionFile;
  entry?: string;
  editionPath: string;
}> = ({ edition, entry, editionPath }) => {
  const look = useBoardRowLook();
  const sorted = [...edition.entries].sort((a, b) =>
    countryNameIn(a.code, edition.year).localeCompare(
      countryNameIn(b.code, edition.year),
    ),
  );

  return (
    <ul className="mt-4 grid gap-1.5 md:grid-cols-2 md:gap-x-6">
      {sorted.map((item) => (
        <li key={item.id}>
          <HistoryLink
            to={historyPath({
              kind: 'edition',
              series: edition.series as EditionSeries,
              year: edition.year,
              entry: entrySegmentOf(item.id),
            })}
            replace={!!entry}
            over={editionPath}
            className="grid grid-cols-1 gap-0.5 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          >
            <HistoryRow
              code={item.code}
              name={countryNameIn(item.code, edition.year)}
              cap="–"
              selected={entry === entrySegmentOf(item.id)}
              look={look}
            />
            <span className="min-w-0 truncate pl-3.5 text-[12px] font-semibold text-white/70">
              <b className="font-bold text-white">{item.artist}</b>, {item.song}
            </span>
          </HistoryLink>
        </li>
      ))}
    </ul>
  );
};

export default HistoryEdition;
