'use client';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo, useState } from 'react';

import { EntryPanelFrame, EntrySheetFrame } from '../../components/EntryFrames';
import HistoryLink from '../../components/HistoryLink';
import PointsByVoter, {
  VOTER_CHIP,
  VOTER_CHIP_LINK,
} from '../../components/PointsByVoter';
import type { EditionSeries } from '../../editionsData';
import { hasHistoryEdition } from '../../editionYears.generated';
import { useEdition } from '../../useHistoryData';
import { pointsReceived, stagesOf } from '../contestDetail';
import { useYoursPath, useYoursText } from '../yoursContext';

import EntryFlagImage from './EntryFlagImage';
import type { ContestDetailState } from './useContestDetail';
import VoterFlag from './VoterFlag';

import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';
import type { BaseCountry } from '@/models';
import type { BoardChannel } from '@/state/scoreboard/boardBallots';
import type { MyContestResult } from '@/types/myResults';

interface YoursEntryProps {
  contest: MyContestResult;
  code: string;
  /** Under the contest's own name and flag. */
  entry: BaseCountry;
  state: ContestDetailState;
  onClose: () => void;
}

/**
 * An entry of one of the fan's contests (docs/history.md §13): who sang
 * what, how it did in each stage, where it really came, who gave it points.
 */
const EntryDetails: React.FC<YoursEntryProps & { headingId: string }> = ({
  contest,
  code,
  entry,
  state,
  onClose,
  headingId,
}) => {
  const yoursPath = useYoursPath();
  const t = useYoursText();
  const th = useTranslations('history');
  const { detail, status, retry } = state;
  const song = detail?.songOf(code);
  const stages = (detail?.stages ?? stagesOf(contest)).filter((stage) =>
    stage.results.some((r) => r.code === code),
  );
  const inFinal = contest.gfResults.some((r) => r.code === code);
  const hasSemis = (contest.semiResults?.length ?? 0) > 0;
  // The final's ballots, else those of the last stage it was in.
  const shown = stages.find((s) => s.isFinal) ?? stages[stages.length - 1];

  return (
    <>
      <div className="flex items-start gap-3 px-5 pt-5">
        <EntryFlagImage
          entry={entry}
          className="h-10 w-[58px] flex-none rounded-md object-cover"
        />
        <div className="min-w-0 flex-1">
          <h3
            id={headingId}
            className="text-[20px] font-extrabold leading-[1.2] tracking-[-0.02em] [overflow-wrap:anywhere]"
          >
            <HistoryLink
              to={yoursPath({ page: 'country', code })}
              className="rounded-md underline decoration-white/20 underline-offset-4 transition-colors hover:decoration-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            >
              {entry.name}
            </HistoryLink>
          </h3>
          {song && (
            <p className="mt-1 text-[13.5px] font-bold leading-[1.35] [overflow-wrap:anywhere]">
              {song.artist}
              {song.artist && song.song ? ', ' : ''}
              <span className="font-semibold text-white/70">{song.song}</span>
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={th('entry.close')}
          title={th('entry.close')}
          className="grid h-[38px] w-[38px] flex-none place-items-center rounded-xl bg-white/[0.06] transition-colors hover:bg-white/[0.11] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        >
          <X className="size-[19px]" aria-hidden />
        </button>
      </div>

      <div className="flex flex-col gap-4 px-5 pb-6 pt-3.5">
        <dl className="flex flex-col gap-1.5">
          {stages.map((stage) => {
            const result = stage.results.find((r) => r.code === code);

            if (!result) return null;
            const running =
              detail?.votes.get(stage.id)?.runningOrder.indexOf(code) ?? -1;
            const parts = [
              th('entry.placeOf', {
                place: result.place,
                count: stage.results.length,
              }),
              th('entry.points', { points: result.points }),
              ...(result.jury !== undefined && result.televote !== undefined
                ? [
                    `${th('edition.channels.jury')} ${result.jury}`,
                    `${th('edition.channels.televote')} ${result.televote}`,
                  ]
                : []),
              ...(stage.isFinal
                ? []
                : [th(inFinal ? 'entry.qualified' : 'entry.notQualified')]),
            ];

            return (
              <StageLine
                key={stage.id}
                label={stage.name ?? th('edition.stages.final')}
              >
                {parts.join(', ')}.
                {running >= 0 &&
                  ` ${th('entry.sang', { running: running + 1 })}`}
              </StageLine>
            );
          })}
          {hasSemis && inFinal && stages.length === 1 && (
            <StageLine label={th('country.numbers.semiFinals')}>
              {t('straight')}
            </StageLine>
          )}
        </dl>

        <RealPlace contest={contest} code={code} />

        {status === 'offline' || status === 'failed' ? (
          <section
            aria-label={th('entry.received')}
            className="rounded-xl border border-white/10 bg-white/[0.06] px-3.5 py-3 text-[13px] font-semibold leading-[1.5] text-white/70"
          >
            <b className="mb-0.5 block font-extrabold text-white">
              {th('entry.received')}
            </b>
            {t(status === 'offline' ? 'votesOffline' : 'votesFailed')}
            {status === 'failed' && (
              <button
                type="button"
                onClick={retry}
                className="ml-1.5 font-bold text-[var(--accent)] underline underline-offset-4"
              >
                {th('tryAgain')}
              </button>
            )}
          </section>
        ) : status === 'loading' ? (
          <p className="text-[13px] font-semibold text-white/55">
            {th('country.votes.loading')}
          </p>
        ) : (
          shown && (
            <Received
              // Another entry or stage starts on its first votes.
              key={shown.id}
              code={code}
              contest={contest}
              state={state}
              stageId={shown.id}
              stageName={shown.name ?? th('edition.stages.final')}
              isSplit={shown.isSplit}
            />
          )
        )}
      </div>
    </>
  );
};

const StageLine: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <div className="grid grid-cols-[104px_minmax(0,1fr)] gap-2.5 text-[13px] leading-[1.4]">
    <dt className="font-extrabold [overflow-wrap:anywhere]">{label}</dt>
    <dd className="font-semibold text-white/70">{children}</dd>
  </div>
);

/** Yours vs reality: only while the contest is the year it was built from. */
const RealPlace: React.FC<{ contest: MyContestResult; code: string }> = ({
  contest,
  code,
}) => {
  const t = useYoursText();
  const th = useTranslations('history');
  const look = useBoardRowLook();
  const series = contest.contestType ?? 'esc';
  const { baseYear } = contest;
  const has =
    baseYear !== undefined &&
    contest.year === baseYear &&
    hasHistoryEdition(series, baseYear) &&
    !code.startsWith('custom-');
  const edition = useEdition(
    has ? (series as EditionSeries) : 'esc',
    has ? baseYear : null,
  );

  if (!has || edition.status !== 'ready') return null;
  const { entries, rounds } = edition.edition;
  const item = entries.find((e) => e.code === code);
  const final = rounds.find((round) => round.stage === 'GF');

  // Not in that edition, or one that wasn't held (2020).
  if (!item || !final) return null;
  const real = final.results.find((r) => r.id === item.id)?.place;
  const yours =
    contest.gfResults.findIndex((r) => r.code === code) + 1 || undefined;
  const line =
    real === undefined
      ? t('real.out')
      : yours === undefined
      ? ''
      : real === yours
      ? t('real.same')
      : t(real > yours ? 'real.lower' : 'real.higher', {
          count: Math.abs(real - yours),
        });

  return (
    <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.06] px-3.5 py-3 text-[13px] font-semibold leading-[1.45] text-white/70">
      <span className="min-w-0 flex-1">
        <b className="block font-extrabold text-white">{t('real.title')}</b>
        {line}
      </span>
      <span
        className={`dp-scoreboard-font grid h-7 min-w-[52px] flex-none place-items-center px-2 text-[12px] font-extrabold tabular-nums ${
          look.rounded ? 'rounded-full' : 'rounded-[3px]'
        } ${
          real === 1
            ? 'bg-countryItem-douzePointsBg text-countryItem-douzePointsText'
            : real === undefined
            ? 'bg-countryItem-unqualifiedPointsBg text-countryItem-unqualifiedPointsText'
            : 'bg-countryItem-juryPointsBg text-countryItem-juryPointsText'
        }`}
      >
        {real === undefined
          ? th('search.nq')
          : th('country.place', { place: real })}
      </span>
    </div>
  );
};

const Received: React.FC<{
  code: string;
  contest: MyContestResult;
  state: ContestDetailState;
  stageId: string;
  stageName: string;
  isSplit: boolean;
}> = ({ code, contest, state, stageId, stageName, isSplit }) => {
  const yoursPath = useYoursPath();
  const t = useYoursText();
  const th = useTranslations('history');
  const { detail } = state;
  const votes = detail?.votes.get(stageId);
  const [channel, setChannel] = useState<string | undefined>();
  const channels = votes?.channels ?? [];
  const active = channels.find((c) => c === channel) ?? channels[0];
  const groups = useMemo(
    () =>
      detail && votes && active
        ? pointsReceived(
            votes.ballots[active] ?? {},
            code,
            (voter) => detail.voterOf(voter).name,
          )
        : [],
    [detail, votes, active, code],
  );

  const labelOf = (c: BoardChannel) =>
    c === 'combined' ? t('combined') : th(`edition.channels.${c}`);

  return (
    <PointsByVoter
      // Two votes but ballots for one (the other typed in): say whose.
      stageName={
        isSplit && channels.length === 1
          ? `${stageName}, ${labelOf(channels[0])}`
          : stageName
      }
      channels={channels.map((c) => ({ value: c, label: labelOf(c) }))}
      channel={active}
      onChannel={setChannel}
      groups={groups}
      douze={votes?.douze}
      empty={t('noBallots')}
      chipOf={(code) => {
        const voter = detail?.voterOf(code) ?? { code, name: code };
        const content = (
          <>
            <VoterFlag voter={voter} size="chip" />
            {voter.name}
          </>
        );

        return contest.participantCodes.includes(code) ? (
          <HistoryLink
            to={yoursPath({ page: 'country', code })}
            className={`${VOTER_CHIP} ${VOTER_CHIP_LINK}`}
          >
            {content}
          </HistoryLink>
        ) : (
          <span className={VOTER_CHIP}>{content}</span>
        );
      }}
    />
  );
};

/** Wide screens: beside the results, rows still clickable. */
export const YoursEntryPanel: React.FC<YoursEntryProps> = (props) => {
  const headingId = `yours-entry-${props.code}`;

  return (
    <EntryPanelFrame headingId={headingId}>
      <EntryDetails {...props} headingId={headingId} />
    </EntryPanelFrame>
  );
};

/** Phones: a sheet over the contest. */
export const YoursEntrySheet: React.FC<YoursEntryProps> = (props) => {
  const headingId = `yours-entry-sheet-${props.code}`;

  return (
    <EntrySheetFrame
      headingId={headingId}
      openKey={props.code}
      onClose={props.onClose}
    >
      <EntryDetails {...props} headingId={headingId} />
    </EntrySheetFrame>
  );
};
