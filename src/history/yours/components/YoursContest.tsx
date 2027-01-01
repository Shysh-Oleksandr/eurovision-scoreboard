'use client';
import {
  BookOpen,
  LayoutGrid,
  List,
  MoreHorizontal,
  Pencil,
  Tv,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo, useRef, useState } from 'react';

import dynamic from 'next/dynamic';

import { usePageFrame } from '../../components/historyFrame';
import HistoryLink from '../../components/HistoryLink';
import { HistoryRow, PlaceBadge } from '../../components/HistoryRow';
import { useElementWidth } from '../../components/useElementWidth';
import VotesGrid, { votersFit } from '../../components/VotesGrid';
import type { EditionSeries } from '../../editionsData';
import { hasHistoryEdition } from '../../editionYears.generated';
import {
  closeHistoryEntry,
  pushHistoryPath,
  stageAskedFor,
} from '../../navigation';
import { historyPath } from '../../route';
import { competitionRanks } from '../../stats/votesView';
import { FINAL, stagesOf, YoursStage, YoursStageVotes } from '../contestDetail';
import { contestTitle } from '../contests';
import {
  useYours,
  useYoursFan,
  useYoursPath,
  useYoursText,
} from '../yoursContext';

import ContestPicture from './ContestPicture';
import { useContestDetail } from './useContestDetail';
import { useOpenOnBoard } from './useOpenOnBoard';
import VoterFlag from './VoterFlag';
import { YoursEntryPanel, YoursEntrySheet } from './YoursEntry';

import { api } from '@/api/client';
import AnchoredMenu, {
  AnchoredMenuItem,
} from '@/components/common/AnchoredMenu';
import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';
import { CONTEST_TYPE_NAMES } from '@/data/contestTypes';
import { PUBLIC_SITE_URL } from '@/helpers/shareUrl';
import { toast } from '@/helpers/toast';
import { FitStep, fitStepAttributes, useFitStep } from '@/hooks/useFitStep';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import type { BaseCountry } from '@/models';
import { useIsOffline } from '@/state/connectivityStore';
import type { BoardChannel } from '@/state/scoreboard/boardBallots';
import type { Contest } from '@/types/contest';
import type { MyContestResult } from '@/types/myResults';

const CreateContestModal = dynamic(
  () =>
    import('@/components/setup/widgets-section/contests/CreateContestModal'),
  { ssr: false },
);

/**
 * One of the fan's contests (docs/history.md §13): an edition's page over
 * its own results. They come from the stored stats at once; songs, the
 * contest's own names and the ballots follow with its snapshot.
 */
const YoursContest: React.FC<{ id: string; entry?: string }> = ({
  id,
  entry,
}) => {
  const yoursPath = useYoursPath();
  const t = useYoursText();
  const { all } = useYours();
  const contest = all.find((c) => c.id === id);

  if (!contest) {
    return (
      <div className="py-10 text-[14px] font-semibold leading-[1.55] text-white/70">
        <p>{t('notYours')}</p>
        <HistoryLink
          to={yoursPath({ page: 'front' })}
          className="mt-3 inline-block font-bold text-[var(--accent)] underline underline-offset-4"
        >
          {t('toYours')}
        </HistoryLink>
      </div>
    );
  }

  return <ContestView key={contest.id} contest={contest} entry={entry} />;
};

const ContestView: React.FC<{ contest: MyContestResult; entry?: string }> = ({
  contest,
  entry,
}) => {
  const yoursPath = useYoursPath();
  const t = useYoursText();
  const th = useTranslations('history');
  const { entries, entryOf: standardEntryOf } = useYours();
  const state = useContestDetail(contest);
  const { detail } = state;
  const stored = useMemo(() => stagesOf(contest), [contest]);
  const stages = detail?.stages ?? stored;
  const [stageId, setStageId] = useState(() => {
    const asked = stageAskedFor();

    return stored.find((s) => s.id === asked)?.id ?? stored[0]?.id ?? FINAL;
  });
  const [view, setView] = useState<'results' | 'grid'>('results');
  const [channel, setChannel] = useState<BoardChannel>('jury');
  const wide = useMediaQuery('(min-width: 1024px)');
  const bodyRef = useRef<HTMLDivElement>(null);
  const width = useElementWidth(bodyRef);
  const stage = stages.find((s) => s.id === stageId) ?? stages[0];
  const votes = stage ? detail?.votes.get(stage.id) : undefined;
  const title = contestTitle(contest);
  const path = yoursPath({ page: 'contest', id: contest.id });
  const entryOf = (code: string): BaseCountry =>
    detail?.entryOf(code) ?? standardEntryOf(code);

  /* The contests beside it in the filter, by year. */
  const frame = useMemo(() => {
    const at = entries.contests.findIndex((c) => c.id === contest.id);
    const arrow = (
      neighbour: MyContestResult | undefined,
      key: 'previous' | 'next',
    ) =>
      neighbour && at >= 0
        ? {
            to: yoursPath({ page: 'contest', id: neighbour.id }),
            label: t(key, { contest: contestTitle(neighbour) }),
            short: neighbour.year === undefined ? '' : String(neighbour.year),
          }
        : null;

    return {
      previous: arrow(entries.contests[at + 1], 'previous'),
      next: arrow(entries.contests[at - 1], 'next'),
      link: contest.isPublic
        ? {
            url: new URL(`?contest=${contest.id}`, PUBLIC_SITE_URL).href,
            title,
          }
        : null,
    };
  }, [entries.contests, contest.id, contest.isPublic, title, t, yoursPath]);

  usePageFrame(frame);

  const voters = votes
    ? Math.max(
        0,
        ...votes.channels.map(
          (c) => Object.keys(votes.ballots[c] ?? {}).length,
        ),
      )
    : 0;
  const canGrid = votersFit(voters, width);
  const showGrid = view === 'grid' && canGrid && !!votes;
  const activeChannel = votes?.channels.includes(channel)
    ? channel
    : votes?.channels[0];
  const open = entry && contest.participantCodes.includes(entry) ? entry : null;
  const panel = !!open && wide;
  const closeEntry = () => closeHistoryEntry(path);
  const entryProps = open
    ? { contest, code: open, state, entry: entryOf(open), onClose: closeEntry }
    : null;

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
          <ContestHeader contest={contest} title={title} entryOf={entryOf} />
          <ContestActions contest={contest} />

          <div className="mt-[18px] flex flex-wrap items-center gap-2.5">
            {stages.length > 1 && (
              <Tabs
                label={th('edition.stagesLabel')}
                value={stage.id}
                onChange={setStageId}
                options={stages.map((s) => ({
                  value: s.id,
                  label: s.name ?? th('edition.stages.final'),
                }))}
              />
            )}
            <span className="flex-1" />
            {showGrid && votes.channels.length > 1 && activeChannel && (
              <Tabs
                label={t('votes')}
                value={activeChannel}
                onChange={(value) => setChannel(value as BoardChannel)}
                options={votes.channels.map((c) => ({
                  value: c,
                  label:
                    c === 'combined'
                      ? t('combined')
                      : th(`edition.channels.${c}`),
                }))}
              />
            )}
            {canGrid && (
              <Tabs
                label={th('grid.view')}
                value={showGrid ? 'grid' : 'results'}
                onChange={(value) => setView(value as 'results' | 'grid')}
                options={[
                  {
                    value: 'results',
                    label: th('grid.results'),
                    icon: <List className="size-[15px]" aria-hidden />,
                  },
                  {
                    value: 'grid',
                    label: th('grid.grid'),
                    icon: <LayoutGrid className="size-[15px]" aria-hidden />,
                  },
                ]}
              />
            )}
          </div>

          {showGrid && activeChannel && detail ? (
            <StageGrid
              contest={contest}
              votes={votes}
              stage={stage}
              channel={activeChannel}
              entry={entry}
              path={path}
              entryOf={entryOf}
              voterOf={detail.voterOf}
            />
          ) : (
            stage && (
              <StageResults
                contest={contest}
                stage={stage}
                entry={entry}
                path={path}
                entryOf={entryOf}
                songOf={detail?.songOf}
                loading={state.status === 'loading'}
              />
            )
          )}
        </div>
        {panel && entryProps && <YoursEntryPanel {...entryProps} />}
      </div>
      {!wide && entryProps && <YoursEntrySheet {...entryProps} />}
    </>
  );
};

/* ------------------------------ the header ------------------------------ */

const textLink =
  'underline decoration-white/20 underline-offset-[3px] transition-colors hover:text-white hover:decoration-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';

const ContestHeader: React.FC<{
  contest: MyContestResult;
  title: string;
  entryOf: (code: string) => BaseCountry;
}> = ({ contest, title, entryOf }) => {
  const yoursPath = useYoursPath();
  const t = useYoursText();
  const th = useTranslations('history');
  const fan = useYoursFan();
  const group = useYours().groupOf(contest);
  const host = contest.host?.name ?? entryOf(contest.hostingCountryCode).name;
  const edition =
    contest.baseYear !== undefined
      ? th('editionTitle', {
          series: CONTEST_TYPE_NAMES[contest.contestType ?? 'esc'],
          year: contest.baseYear,
        })
      : '';

  return (
    <header className="flex items-start gap-3 2cols:gap-[18px]">
      <ContestPicture
        contest={contest}
        className="size-[72px] rounded-xl 2cols:size-[108px]"
      />
      <div className="min-w-0">
        <h2 className="text-[22px] font-extrabold leading-[1.15] tracking-[-0.025em] text-balance [overflow-wrap:anywhere] 2cols:text-[28px]">
          {title}
        </h2>
        <p className="mt-1 text-[12.5px] font-semibold leading-[1.5] text-white/70 [overflow-wrap:anywhere] 2cols:mt-1.5 2cols:text-[13.5px]">
          {contest.venue ? `${contest.venue}, ` : ''}
          <HistoryLink
            to={yoursPath({
              page: 'country',
              code: contest.hostingCountryCode,
            })}
            className={textLink}
          >
            {host}
          </HistoryLink>
          .{contest.hosts && ` ${t('presentedBy', { names: contest.hosts })}`}
        </p>
        {contest.description && (
          <p className="mt-1 max-w-[72ch] whitespace-pre-line text-[12.5px] font-semibold leading-[1.5] text-white/70 [overflow-wrap:anywhere] 2cols:text-[13.5px]">
            {contest.description}
          </p>
        )}
        <p className="mt-1 text-[12.5px] font-semibold leading-[1.5] text-white/55 2cols:text-[13.5px]">
          {edition && `${t('builtFrom', { edition })} `}
          {group
            ? t(contest.isPublic ? 'publicIn' : 'privateIn', { group })
            : // Another fan's are public, or they wouldn't be here.
              !fan && t(contest.isPublic ? 'public' : 'private')}
        </p>
      </div>
    </header>
  );
};

/* ------------------------------ the actions ------------------------------ */

/** Roomiest first: every action; the ones that aren't the main one in ⋯. */
const STEPS: readonly FitStep[] = [{ actions: 'all' }, { actions: 'compact' }];

const ContestActions: React.FC<{ contest: MyContestResult }> = ({
  contest,
}) => {
  const t = useYoursText();
  const th = useTranslations('history');
  const tContests = useTranslations('widgets.contests');
  const tOffline = useTranslations('offline');
  const offline = useIsOffline();
  const isOwn = !useYoursFan();
  const { open, opening } = useOpenOnBoard();
  const rowRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState<Contest | null>(null);
  const step = STEPS[useFitStep(rowRef, STEPS)];
  const series = contest.contestType ?? 'esc';
  const year = contest.baseYear;
  const needsConnection = offline ? tOffline('needsConnection') : undefined;

  const edit = async () => {
    try {
      const { data } = await api.get<Contest>(`/contests/${contest.id}`);

      setEditing(data);
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message || tContests('failedToLoadContest'),
      );
    }
  };

  const actions: {
    id: string;
    label: string;
    icon: React.ReactNode;
    disabled?: boolean;
    run: () => void;
  }[] = [
    ...(isOwn
      ? [
          {
            id: 'edit',
            label: t('edit'),
            icon: <Pencil className="size-4" aria-hidden />,
            disabled: offline,
            run: () => void edit(),
          },
        ]
      : []),
    ...(year !== undefined && hasHistoryEdition(series, year)
      ? [
          {
            id: 'edition',
            label: t('seeEdition', {
              edition: th('editionTitle', {
                series: th(`series.${series as EditionSeries}`),
                year,
              }),
            }),
            icon: <BookOpen className="size-4" aria-hidden />,
            run: () =>
              pushHistoryPath(
                historyPath({
                  kind: 'edition',
                  series: series as EditionSeries,
                  year,
                }),
              ),
          },
        ]
      : []),
  ];
  const items: AnchoredMenuItem[] = actions.map((action) => ({
    label: action.label,
    icon: action.icon,
    disabled: action.disabled,
    description: action.disabled ? needsConnection : undefined,
    onClick: action.run,
  }));

  return (
    <div
      ref={rowRef}
      {...fitStepAttributes(step)}
      className="mt-4 flex flex-nowrap gap-2 overflow-hidden"
    >
      <button
        type="button"
        onClick={() => void open(contest.id)}
        disabled={offline || opening}
        title={needsConnection}
        className="dp-cta inline-flex h-[40px] flex-none items-center gap-2 whitespace-nowrap rounded-xl px-4 text-[13px] font-extrabold uppercase leading-none tracking-[0.01em] disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Tv className="size-4" aria-hidden />
        {t('openBoard')}
      </button>
      {actions.map((action) => (
        <button
          key={action.id}
          type="button"
          onClick={action.run}
          disabled={action.disabled}
          title={action.disabled ? needsConnection : undefined}
          className="dp-act inline-flex h-[40px] flex-none items-center gap-2 whitespace-nowrap rounded-xl px-3.5 text-[13px] font-extrabold leading-none disabled:cursor-not-allowed disabled:opacity-40 [[data-actions=compact]_&]:hidden [&_svg]:text-[var(--accent)]"
        >
          {action.icon}
          {action.label}
        </button>
      ))}
      {actions.length > 0 && (
        <button
          ref={moreRef}
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label={th('actions.more')}
          title={th('actions.more')}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          className="dp-act grid h-[40px] w-[40px] flex-none place-items-center rounded-xl [[data-actions=all]_&]:hidden"
        >
          <MoreHorizontal className="size-5" aria-hidden />
        </button>
      )}
      <AnchoredMenu
        open={menuOpen && step.actions !== 'all'}
        anchor={moreRef.current}
        onClose={() => setMenuOpen(false)}
        items={items}
        placement="bottom-start"
        minWidth={240}
        ariaLabel={th('actions.more')}
      />
      {editing && (
        // Over History (z-index 1004): a save refreshes this page.
        <CreateContestModal
          isOpen
          onClose={() => setEditing(null)}
          mode="details"
          contest={editing}
          overlayClassName="!z-[1006]"
        />
      )}
    </div>
  );
};

/** A segmented switch in the simulation's well (`dp-sim-seg`). */
const Tabs: React.FC<{
  label: string;
  value: string;
  options: { value: string; label: string; icon?: React.ReactNode }[];
  onChange: (value: string) => void;
}> = ({ label, value, options, onChange }) => (
  <div
    role="tablist"
    aria-label={label}
    className="dp-sim-seg flex w-max max-w-full gap-0.5 overflow-x-auto rounded-xl p-[3px] [scrollbar-width:none]"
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
        } inline-flex h-[34px] flex-none items-center gap-1.5 whitespace-nowrap rounded-[9px] px-3 text-[13px] font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent`}
      >
        {option.icon}
        {option.label}
      </button>
    ))}
  </div>
);

/* ------------------------------ the results ------------------------------ */

/** Literal for Tailwind. */
const SPLIT_COLUMNS =
  'md:grid-cols-[28px_minmax(0,260px)_minmax(0,1fr)_76px_76px]';
const COLUMNS = 'md:grid-cols-[28px_minmax(0,260px)_minmax(0,1fr)]';

const StageResults: React.FC<{
  contest: MyContestResult;
  stage: YoursStage;
  entry?: string;
  path: string;
  entryOf: (code: string) => BaseCountry;
  songOf?: (code: string) => { artist?: string; song?: string } | undefined;
  loading: boolean;
}> = ({ contest, stage, entry, path, entryOf, songOf, loading }) => {
  const yoursPath = useYoursPath();
  const th = useTranslations('history');
  const look = useBoardRowLook();
  const finalists = useMemo(
    () => new Set(contest.gfResults.map((r) => r.code)),
    [contest],
  );
  const columns = stage.isSplit ? SPLIT_COLUMNS : COLUMNS;
  const hasSongs = !!songOf && stage.results.some((r) => songOf(r.code));

  return (
    <div className="mt-3.5">
      {(hasSongs || stage.isSplit) && (
        <div
          className={`hidden gap-3 pb-1.5 text-[12px] font-bold text-white/55 md:grid ${columns}`}
          aria-hidden
        >
          <span />
          <span>{th('edition.columns.country')}</span>
          <span>{hasSongs ? th('edition.columns.song') : ''}</span>
          {stage.isSplit && (
            <>
              <span className="truncate text-right">
                {th('edition.channels.jury')}
              </span>
              <span className="truncate text-right">
                {th('edition.channels.televote')}
              </span>
            </>
          )}
        </div>
      )}
      <ol className="flex flex-col gap-1 md:gap-1.5">
        {stage.results.map((result) => {
          const item = entryOf(result.code);
          const song = songOf?.(result.code);
          const isWinner = stage.isFinal && result.code === contest.winnerCode;
          const isOut = !stage.isFinal && !finalists.has(result.code);

          return (
            <li key={result.code}>
              <HistoryLink
                to={yoursPath({
                  page: 'contest',
                  id: contest.id,
                  entry: result.code,
                })}
                replace={!!entry}
                over={path}
                aria-current={entry === result.code ? 'page' : undefined}
                className={`group grid grid-cols-[28px_minmax(0,1fr)] items-center gap-x-2.5 gap-y-0.5 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent md:gap-x-3 ${columns}`}
              >
                <PlaceBadge look={look}>{result.place}</PlaceBadge>
                <HistoryRow
                  code={item.code}
                  name={item.name}
                  flag={item.flag}
                  cap={result.points}
                  tone={isWinner ? 'douze' : isOut ? 'out' : 'jury'}
                  selected={entry === result.code}
                  look={look}
                  className="transition-[box-shadow,transform] group-hover:-translate-y-px group-hover:shadow-[0_2px_8px_rgb(0_0_0/25%)]"
                />
                {/* The line's height is kept while the songs load. */}
                {song || loading || stage.isSplit ? (
                  <span
                    className={`col-start-2 min-w-0 truncate pl-3.5 text-[12px] font-semibold text-white/70 md:col-start-auto md:block md:pl-0 md:text-[12.5px] ${
                      song || loading ? 'min-h-[18px] md:min-h-0' : 'hidden'
                    }`}
                  >
                    {song?.artist && (
                      <b className="font-bold text-white">{song.artist}</b>
                    )}
                    {song?.artist && song.song ? ', ' : ''}
                    {song?.song}
                  </span>
                ) : null}
                {stage.isSplit && (
                  <>
                    <span className="hidden text-right text-[13px] font-bold tabular-nums text-white/70 md:block">
                      {result.jury ?? ''}
                    </span>
                    <span className="hidden text-right text-[13px] font-bold tabular-nums text-white/70 md:block">
                      {result.televote ?? ''}
                    </span>
                  </>
                )}
              </HistoryLink>
            </li>
          );
        })}
      </ol>
    </div>
  );
};

/* ------------------------------ the grid ------------------------------ */

const StageGrid: React.FC<{
  contest: MyContestResult;
  votes: YoursStageVotes;
  stage: YoursStage;
  channel: BoardChannel;
  entry?: string;
  path: string;
  entryOf: (code: string) => BaseCountry;
  voterOf: (code: string) => { code: string; name: string; flag?: string };
}> = ({ contest, votes, stage, channel, entry, path, entryOf, voterOf }) => {
  const yoursPath = useYoursPath();
  const ballots = votes.ballots[channel];
  // An entry more than once on a ballot (a setting): its points add up.
  const given = useMemo(() => {
    const byVoter = new Map<string, Map<string, number>>();

    Object.entries(ballots ?? {}).forEach(([voter, ballot]) => {
      const sums = new Map<string, number>();

      ballot.forEach(([code, points]) =>
        sums.set(code, (sums.get(code) ?? 0) + points),
      );
      byVoter.set(voter, sums);
    });

    return byVoter;
  }, [ballots]);
  const pointsOf = (row: YoursStage['results'][number]) =>
    channel === 'combined' || !stage.isSplit
      ? row.points
      : row[channel as 'jury' | 'televote'] ?? 0;
  const rows = [...stage.results].sort((a, b) => pointsOf(b) - pointsOf(a));
  const ranks = competitionRanks(rows, pointsOf);

  return (
    <VotesGrid
      rows={rows.map((row, i) => {
        const item = entryOf(row.code);

        return {
          code: row.code,
          name: item.name,
          flag: item.flag,
          points: pointsOf(row),
          rank: ranks[i],
          to: yoursPath({
            page: 'contest',
            id: contest.id,
            entry: row.code,
          }),
          selected: entry === row.code,
        };
      })}
      voters={[...given.keys()]
        .map(voterOf)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((voter) => ({
          code: voter.code,
          name: voter.name,
          short: /^(custom|juror)-/.test(voter.code)
            ? voter.name.slice(0, 3).toUpperCase()
            : voter.code,
          mark: <VoterFlag voter={voter} size="grid" />,
          ...(contest.participantCodes.includes(voter.code)
            ? { to: yoursPath({ page: 'country', code: voter.code }) }
            : {}),
        }))}
      pointsFrom={(voter, code) => given.get(voter)?.get(code)}
      replace={!!entry}
      over={path}
      douze={votes.douze}
    />
  );
};

export default YoursContest;
